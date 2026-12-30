// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { DEMO_AN, DEMO_BINH } from '~/testing/drivers';
import { server } from '~/testing/msw/server';

// The drivers of the web (section "Làm mới web" of the plan of PCAR-154, NFR4, NFR5): read from the api into a cache
// tagged fleet, with the last good answer of each language when the api fails, and `null` when the web has never read
// one, which is not an empty list (AC8). cacheLife and cacheTag only run inside Next, so the test replaces them.

const { cacheLife, cacheTag } = vi.hoisted(() => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife, cacheTag }));

const DRIVERS_URL = 'https://api.example.test/api/v1/drivers';

const FRESH_LIFE = { revalidate: 900 };
const FALLBACK_LIFE = { revalidate: 60, expire: 60 };

const listOf = (locale: string, ...drivers: unknown[]) => ({ locale, drivers });

/** Answers these drivers in the language asked for. */
const answering = (...drivers: unknown[]) =>
  http.get(DRIVERS_URL, ({ request }) =>
    HttpResponse.json(listOf(new URL(request.url).searchParams.get('locale') ?? '', ...drivers)),
  );
const failing = http.get(DRIVERS_URL, () => HttpResponse.json({}, { status: 503 }));

/** A fresh module each time, so the last good answers of one test do not leak into the next. */
async function loadModule() {
  vi.resetModules();
  return import('~/lib/fleet/get-drivers');
}

beforeEach(() => {
  cacheLife.mockClear();
  cacheTag.mockClear();
});

describe('fetchDrivers', () => {
  test('asks the api for the drivers in the language', async () => {
    const asked: string[] = [];
    server.use(
      http.get(DRIVERS_URL, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(listOf('ko', DEMO_AN));
      }),
    );
    const { fetchDrivers } = await loadModule();

    await expect(fetchDrivers('ko')).resolves.toEqual(listOf('ko', DEMO_AN));
    expect(asked).toEqual(['?locale=ko']);
  });

  test('rejects a body of the wrong shape, and the answer of another language', async () => {
    const { fetchDrivers } = await loadModule();

    server.use(http.get(DRIVERS_URL, () => HttpResponse.json({ locale: 'en' })));
    await expect(fetchDrivers('en')).rejects.toMatchObject({ kind: 'validation' });

    server.use(http.get(DRIVERS_URL, () => HttpResponse.json(listOf('vi'))));
    await expect(fetchDrivers('en')).rejects.toMatchObject({ kind: 'validation' });
  });

  test('gives up when the api does not answer within the timeout', async () => {
    server.use(
      http.get(DRIVERS_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(listOf('en'));
      }),
    );
    const { fetchDrivers } = await loadModule();

    await expect(fetchDrivers('en', 20)).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('getDrivers', () => {
  test('NFR4 returns the answer of the api, tagged fleet, for 15 minutes', async () => {
    server.use(answering(DEMO_AN, DEMO_BINH));
    const { getDrivers } = await loadModule();

    await expect(getDrivers('en')).resolves.toEqual(listOf('en', DEMO_AN, DEMO_BINH));
    expect(cacheTag).toHaveBeenCalledExactlyOnceWith('fleet');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test('NFR5 tells "no driver shows", an empty list, from "never read", null for 60 seconds', async () => {
    const { getDrivers } = await loadModule();

    server.use(failing);
    await expect(getDrivers('en')).resolves.toBeNull();
    expect(cacheLife).toHaveBeenLastCalledWith(FALLBACK_LIFE);

    server.use(answering());
    await expect(getDrivers('en')).resolves.toEqual(listOf('en'));
    expect(cacheLife).toHaveBeenLastCalledWith(FRESH_LIFE);
  });

  test('NFR5 keeps the last good answer of each language for 60 seconds when the api fails later', async () => {
    server.use(answering(DEMO_AN));
    const { getDrivers } = await loadModule();
    await getDrivers('en');
    await getDrivers('vi');
    cacheLife.mockClear();

    server.use(failing);

    await expect(getDrivers('en')).resolves.toEqual(listOf('en', DEMO_AN));
    await expect(getDrivers('vi')).resolves.toEqual(listOf('vi', DEMO_AN));
    await expect(getDrivers('ko')).resolves.toBeNull();
    expect(cacheLife.mock.calls).toEqual([[FALLBACK_LIFE], [FALLBACK_LIFE], [FALLBACK_LIFE]]);
  });

  test('AC17 a driver who no longer shows never comes back from the last good answer of another language', async () => {
    server.use(answering(DEMO_AN, DEMO_BINH));
    const { getDrivers } = await loadModule();
    await getDrivers('en');
    await getDrivers('ko');

    server.use(answering(DEMO_BINH));
    await getDrivers('en');
    server.use(failing);

    await expect(getDrivers('en')).resolves.toEqual(listOf('en', DEMO_BINH));
    await expect(getDrivers('ko')).resolves.toBeNull();
  });
});
