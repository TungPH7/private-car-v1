// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

/**
 * Env TÁCH client/server (folder 15): `server.ts` `extends` `client.ts`. Test cả nhánh validate
 * hợp lệ lẫn fail-fast (thiếu/sai → throw lúc import). Dùng `@vitest-environment node` vì t3-env
 * coi môi trường có `window` là CLIENT → đọc biến server sẽ throw (jsdom có window).
 *
 * The variables of NFR15 of PCAR-8 are read when the server runs, not written into the build, and the plan of PCAR-8
 * (Environment Variables) says how each one behaves when it is set, missing or malformed.
 */
const VALID = {
  API_URL: 'https://api.example.test',
  SITE_URL: 'https://site.example.test',
};

const OPTIONAL = [
  'SITE_INDEXING',
  'GA4_MEASUREMENT_ID',
  'GOOGLE_ADS_ID',
  'REVALIDATE_SECRET',
  'NAVER_SITE_VERIFICATION',
] as const;

// 32 ASCII characters are 32 bytes, the shortest secret the webhook accepts.
const SECRET_OF_32_BYTES = 'a'.repeat(32);

beforeEach(() => {
  vi.resetModules(); // để mỗi import chạy lại createEnv với process.env hiện tại
  for (const [key, value] of Object.entries(VALID)) vi.stubEnv(key, value);
  // The machine running the tests may have any of them: each test starts with none.
  for (const key of OPTIONAL) vi.stubEnv(key, '');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function loadServerEnv() {
  const { env } = await import('~/config/env/server');
  return env;
}

test('server env hợp lệ → đọc được cả biến server lẫn biến shared (extends)', async () => {
  const env = await loadServerEnv();
  expect(env.API_URL).toBe(VALID.API_URL);
  expect(env.SITE_URL).toBe(VALID.SITE_URL);
  expect(env.NODE_ENV).toBe('test'); // kế thừa từ clientEnv
});

test('the client env has no site URL: the public URL is a server variable read at run time', async () => {
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://site.example.test');
  const { clientEnv } = await import('~/config/env/client');
  expect(Object.keys(clientEnv)).not.toContain('NEXT_PUBLIC_SITE_URL');
});

test('the build script needs no secret: the server checks them when it starts', async () => {
  vi.stubEnv('npm_lifecycle_event', 'build');
  vi.stubEnv('API_URL', '');
  vi.stubEnv('SITE_URL', '');
  const env = await loadServerEnv();
  expect(env.API_URL).toBeUndefined();
  expect(env.SITE_URL).toBeUndefined();
});

test('API_URL sai định dạng → throw (fail-fast)', async () => {
  vi.stubEnv('API_URL', 'not-a-url');
  await expect(loadServerEnv()).rejects.toThrow();
});

test('the server needs no AUTH_SECRET: the web has no sign-in of its own (PCAR-13)', async () => {
  vi.stubEnv('AUTH_SECRET', '');
  const env = await loadServerEnv();
  expect(env.API_URL).toBe(VALID.API_URL);
  expect(Object.keys(env)).not.toContain('AUTH_SECRET');
});

describe('SITE_URL, the public URL of the environment', () => {
  test('keeps the origin it is given', async () => {
    vi.stubEnv('SITE_URL', 'https://private-car-v1-dev.ao.t2g.io.vn');
    const env = await loadServerEnv();
    expect(env.SITE_URL).toBe('https://private-car-v1-dev.ao.t2g.io.vn');
  });

  test('drops a trailing slash, so canonical URLs have none before the path', async () => {
    vi.stubEnv('SITE_URL', 'http://localhost:3100/');
    const env = await loadServerEnv();
    expect(env.SITE_URL).toBe('http://localhost:3100');
  });

  test('missing → the server does not start', async () => {
    vi.stubEnv('SITE_URL', '');
    await expect(loadServerEnv()).rejects.toThrow();
  });

  test('not a URL → the server does not start', async () => {
    vi.stubEnv('SITE_URL', 'private-car-v1.ao.t2g.io.vn');
    await expect(loadServerEnv()).rejects.toThrow();
  });

  test('a URL that is not http or https → the server does not start', async () => {
    vi.stubEnv('SITE_URL', 'ftp://private-car-v1.ao.t2g.io.vn');
    await expect(loadServerEnv()).rejects.toThrow();
  });
});

describe('SITE_INDEXING, the indexing flag', () => {
  test('exactly "true" → on', async () => {
    vi.stubEnv('SITE_INDEXING', 'true');
    const env = await loadServerEnv();
    expect(env.SITE_INDEXING).toBe(true);
  });

  test('missing → off', async () => {
    const env = await loadServerEnv();
    expect(env.SITE_INDEXING).toBe(false);
  });

  test.each(['TRUE', '1', 'yes', 'false', ' true'])('"%s" → off', async (value) => {
    vi.stubEnv('SITE_INDEXING', value);
    const env = await loadServerEnv();
    expect(env.SITE_INDEXING).toBe(false);
  });
});

describe('GA4_MEASUREMENT_ID', () => {
  test('a measurement ID → kept', async () => {
    vi.stubEnv('GA4_MEASUREMENT_ID', 'G-TEST000000');
    const env = await loadServerEnv();
    expect(env.GA4_MEASUREMENT_ID).toBe('G-TEST000000');
  });

  test('missing → none', async () => {
    const env = await loadServerEnv();
    expect(env.GA4_MEASUREMENT_ID).toBeUndefined();
  });

  test.each(['UA-12345-1', 'g-test000000', 'G-', 'AW-000000000'])(
    'malformed "%s" → none, and the server still starts',
    async (value) => {
      vi.stubEnv('GA4_MEASUREMENT_ID', value);
      const env = await loadServerEnv();
      expect(env.GA4_MEASUREMENT_ID).toBeUndefined();
    },
  );
});

describe('GOOGLE_ADS_ID', () => {
  test('a Google Ads ID → kept', async () => {
    vi.stubEnv('GOOGLE_ADS_ID', 'AW-000000000');
    const env = await loadServerEnv();
    expect(env.GOOGLE_ADS_ID).toBe('AW-000000000');
  });

  test('missing → none', async () => {
    const env = await loadServerEnv();
    expect(env.GOOGLE_ADS_ID).toBeUndefined();
  });

  test.each(['AW-', 'AW-abc', 'G-TEST000000', 'aw-000000000'])(
    'malformed "%s" → none, and the server still starts',
    async (value) => {
      vi.stubEnv('GOOGLE_ADS_ID', value);
      const env = await loadServerEnv();
      expect(env.GOOGLE_ADS_ID).toBeUndefined();
    },
  );
});

describe('REVALIDATE_SECRET, the secret of the webhook', () => {
  test('32 bytes or more → kept', async () => {
    vi.stubEnv('REVALIDATE_SECRET', SECRET_OF_32_BYTES);
    const env = await loadServerEnv();
    expect(env.REVALIDATE_SECRET).toBe(SECRET_OF_32_BYTES);
  });

  test('missing → none, and the server still starts', async () => {
    const env = await loadServerEnv();
    expect(env.REVALIDATE_SECRET).toBeUndefined();
  });

  test('under 32 bytes → none, and the server still starts', async () => {
    vi.stubEnv('REVALIDATE_SECRET', 'a'.repeat(31));
    const env = await loadServerEnv();
    expect(env.REVALIDATE_SECRET).toBeUndefined();
  });

  test('counts bytes, not characters: 16 two-byte characters are 32 bytes', async () => {
    vi.stubEnv('REVALIDATE_SECRET', 'é'.repeat(16));
    const env = await loadServerEnv();
    expect(env.REVALIDATE_SECRET).toBe('é'.repeat(16));
  });
});

describe('NAVER_SITE_VERIFICATION', () => {
  test('set → kept', async () => {
    vi.stubEnv('NAVER_SITE_VERIFICATION', '0123456789abcdef0123456789abcdef01234567');
    const env = await loadServerEnv();
    expect(env.NAVER_SITE_VERIFICATION).toBe('0123456789abcdef0123456789abcdef01234567');
  });

  test('missing → none', async () => {
    const env = await loadServerEnv();
    expect(env.NAVER_SITE_VERIFICATION).toBeUndefined();
  });

  test('blank → none', async () => {
    vi.stubEnv('NAVER_SITE_VERIFICATION', '   ');
    const env = await loadServerEnv();
    expect(env.NAVER_SITE_VERIFICATION).toBeUndefined();
  });
});
