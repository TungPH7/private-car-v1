// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { server } from '~/testing/msw/server';

// Epic PCAR-104, Story PCAR-118. The hourly packages of the web (section "Dữ liệu tour trên web" of the plan, NFR1,
// NFR3): read from the api into a cache tagged routes, with the last good answer when the api fails, and `null` when the
// web has never read one, which is not "no package". cacheLife and cacheTag only run inside Next, so the test replaces
// them and reads which lifetime each outcome asked for. The api is the URL of vitest.config.ts.

const { cacheLife, cacheTag } = vi.hoisted(() => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife, cacheTag }));

const PACKAGES_URL = 'https://api.example.test/api/v1/hourly-packages';

const FRESH_LIFE = { revalidate: 900 };
const FALLBACK_LIFE = { revalidate: 60, expire: 60 };

/** The packages of the dev seed. */
const PACKAGES = {
  vndPerUsd: 26_000,
  packages: [
    {
      id: 'package-4-hours',
      hours: 4,
      kmLimit: 50,
      prices: [
        { vehicleType: 'seat-4', vnd: 800_000, extraHourVnd: 150_000, extraKmVnd: 8_000 },
        { vehicleType: 'seat-7', vnd: 1_000_000, extraHourVnd: 200_000, extraKmVnd: 10_000 },
      ],
    },
    {
      id: 'package-8-hours',
      hours: 8,
      kmLimit: 100,
      prices: [{ vehicleType: 'seat-4', vnd: 1_300_000, extraHourVnd: null, extraKmVnd: null }],
    },
  ],
};

const answering = (body: unknown) => http.get(PACKAGES_URL, () => HttpResponse.json(body as never));
const failing = http.get(PACKAGES_URL, () => HttpResponse.json({}, { status: 503 }));

/** A fresh module each time, so the last good answer of one test does not leak into the next. */
async function loadModule() {
  vi.resetModules();
  return import('~/lib/tours/get-hourly-packages');
}

beforeEach(() => {
  cacheLife.mockClear();
  cacheTag.mockClear();
});

describe('fetchHourlyPackages', () => {
  test('reads the packages in the order of the admin, whatever the language of the page', async () => {
    const asked: string[] = [];
    server.use(
      http.get(PACKAGES_URL, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(PACKAGES);
      }),
    );
    const { fetchHourlyPackages } = await loadModule();

    await expect(fetchHourlyPackages()).resolves.toEqual(PACKAGES);
    expect(asked).toEqual(['']);
  });

  test('rejects a response of the wrong shape', async () => {
    server.use(answering({ ...PACKAGES, packages: 'none' }));
    const { fetchHourlyPackages } = await loadModule();

    await expect(fetchHourlyPackages()).rejects.toMatchObject({ kind: 'validation' });
  });

  test('gives up when the api does not answer within the timeout', async () => {
    server.use(
      http.get(PACKAGES_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(PACKAGES);
      }),
    );
    const { fetchHourlyPackages } = await loadModule();

    await expect(fetchHourlyPackages(20)).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('getHourlyPackages', () => {
  test('NFR1 returns the packages of the api, tagged routes, for 15 minutes', async () => {
    server.use(answering(PACKAGES));
    const { getHourlyPackages } = await loadModule();

    await expect(getHourlyPackages()).resolves.toEqual(PACKAGES);
    expect(cacheTag).toHaveBeenCalledWith('routes');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test('NFR3 returns null, not an empty list, for 60 seconds when the api has never answered', async () => {
    server.use(failing);
    const { getHourlyPackages } = await loadModule();

    await expect(getHourlyPackages()).resolves.toBeNull();
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('NFR3 keeps the last good packages for 60 seconds when the api fails later', async () => {
    server.use(answering(PACKAGES));
    const { getHourlyPackages } = await loadModule();
    await getHourlyPackages();
    cacheLife.mockClear();

    server.use(failing);

    await expect(getHourlyPackages()).resolves.toEqual(PACKAGES);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('NFR3 replaces the last good packages with each new answer, an empty list included', async () => {
    server.use(answering(PACKAGES));
    const { getHourlyPackages } = await loadModule();
    await getHourlyPackages();
    server.use(answering({ vndPerUsd: 26_000, packages: [] }));
    await getHourlyPackages();

    server.use(failing);

    await expect(getHourlyPackages()).resolves.toEqual({ vndPerUsd: 26_000, packages: [] });
  });
});
