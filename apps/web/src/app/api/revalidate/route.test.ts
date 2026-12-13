// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// The revalidation webhook of the web (API Contract "Webhook làm mới của web" of the plan of PCAR-8, NFR12, AC30): the
// api posts `{ tags }` with `Authorization: Bearer <REVALIDATE_SECRET>`, and the web expires those tags of its cache at
// once, so the next page shows the new brand and theme. revalidateTag only runs inside Next, so the test replaces it
// and reads which tags each call expired. The secret is read from the env when the route module loads.

const { revalidateTag } = vi.hoisted(() => ({ revalidateTag: vi.fn() }));
vi.mock('next/cache', () => ({ revalidateTag }));

const URL_OF_WEBHOOK = 'https://site.example.test/api/revalidate';
// 32 ASCII characters are 32 bytes, the shortest secret the web accepts.
const SECRET = 'lantern-drivers-test-secret-0001';

/** The route module, loaded after the env of the test is set. */
async function loadRoute() {
  vi.resetModules();
  return import('~/app/api/revalidate/route');
}

/** The logger the route of the last `loadRoute()` writes to. */
async function loadLogger() {
  const { logger } = await import('~/lib/logger/app-logger');
  return logger;
}

/** A call of the api; `null` sends no Authorization header. */
function webhookCall(body: unknown, authorization: string | null = `Bearer ${SECRET}`): Request {
  return new Request(URL_OF_WEBHOOK, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(authorization === null ? {} : { authorization }),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  revalidateTag.mockClear();
  vi.stubEnv('REVALIDATE_SECRET', SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('POST with the secret and tags of the allow list', () => {
  test('expires each tag at once and answers 200 with the tags it revalidated', async () => {
    const { POST } = await loadRoute();

    const response = await POST(webhookCall({ tags: ['brand', 'holiday-theme'] }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ revalidated: ['brand', 'holiday-theme'] });
    expect(revalidateTag.mock.calls).toEqual([
      ['brand', { expire: 0 }],
      ['holiday-theme', { expire: 0 }],
    ]);
  });

  test('expires only the tag the api names, as after a change of the holiday theme', async () => {
    const { POST } = await loadRoute();

    const response = await POST(webhookCall({ tags: ['holiday-theme'] }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ revalidated: ['holiday-theme'] });
    expect(revalidateTag.mock.calls).toEqual([['holiday-theme', { expire: 0 }]]);
  });

  test('expires the routes tag, which the api sends in a call of its own (PCAR-52)', async () => {
    const { POST } = await loadRoute();

    const response = await POST(webhookCall({ tags: ['routes'] }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ revalidated: ['routes'] });
    expect(revalidateTag.mock.calls).toEqual([['routes', { expire: 0 }]]);
  });

  test('logs the tags it revalidated, and never the secret', async () => {
    const { POST } = await loadRoute();
    const info = vi.spyOn(await loadLogger(), 'info');

    await POST(webhookCall({ tags: ['brand'] }));

    expect(info).toHaveBeenCalledWith('revalidate.done', { tags: ['brand'] });
    expect(JSON.stringify(info.mock.calls)).not.toContain(SECRET);
  });
});

describe('401 UNAUTHORIZED', () => {
  test.each([
    ['no Authorization header', null],
    ['another secret', `Bearer ${SECRET.replace(/1$/, '2')}`],
    ['the secret in another scheme', `Basic ${SECRET}`],
  ])('answers 401 to %s, and expires nothing', async (_, authorization) => {
    const { POST } = await loadRoute();

    const response = await POST(webhookCall({ tags: ['brand'] }, authorization));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'UNAUTHORIZED', message: expect.any(String) as string },
    });
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test('checks the secret before the body, so a caller without it learns nothing of the tags', async () => {
    const { POST } = await loadRoute();

    const response = await POST(webhookCall({ tags: ['products'] }, 'Bearer wrong'));

    expect(response.status).toBe(401);
  });

  test('logs the refusal with its code, and never the token it was sent', async () => {
    const { POST } = await loadRoute();
    const warn = vi.spyOn(await loadLogger(), 'warn');

    await POST(webhookCall({ tags: ['brand'] }, 'Bearer a-token-an-attacker-guessed-0000'));

    expect(warn).toHaveBeenCalledWith('revalidate.refused', { code: 'UNAUTHORIZED' });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('a-token-an-attacker-guessed');
  });
});

describe('400 INVALID_TAGS', () => {
  test.each([
    ['a body that is not JSON', '{"tags": [brand]'],
    ['no tags', { tags: [] }],
    ['a tag outside the allow list', { tags: ['brand', 'products'] }],
    ['a tag named twice', { tags: ['brand', 'brand'] }],
    ['more than 10 tags', { tags: Array.from({ length: 11 }, () => 'brand') }],
    ['another shape', { tag: 'brand' }],
  ])('answers 400 to %s, and expires no tag at all', async (_, body) => {
    const { POST } = await loadRoute();

    const response = await POST(webhookCall(body));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'INVALID_TAGS', message: expect.any(String) as string },
    });
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe('503 NOT_CONFIGURED', () => {
  test('answers 503 to every call when the web has no secret', async () => {
    vi.stubEnv('REVALIDATE_SECRET', '');
    const { POST } = await loadRoute();

    const response = await POST(webhookCall({ tags: ['brand'] }));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'NOT_CONFIGURED', message: expect.any(String) as string },
    });
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test('answers 503 when the secret of the web is under 32 bytes, even to a caller that sends it', async () => {
    const short = 'a'.repeat(31);
    vi.stubEnv('REVALIDATE_SECRET', short);
    const { POST } = await loadRoute();

    const response = await POST(webhookCall({ tags: ['brand'] }, `Bearer ${short}`));

    expect(response.status).toBe(503);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe('405 for any method but POST', () => {
  test.each(['GET', 'HEAD', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const)(
    'answers 405 to %s with Allow: POST, and expires nothing',
    async (method) => {
      const route = await loadRoute();

      const response = route[method]();

      expect(response.status).toBe(405);
      expect(response.headers.get('allow')).toBe('POST');
      expect(revalidateTag).not.toHaveBeenCalled();
    },
  );
});
