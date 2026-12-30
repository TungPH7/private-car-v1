// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { server } from '~/testing/msw/server';
import { COMPLETE_CAR, EMPTY_CAR } from '~/testing/vehicle-types';

// The vehicle types of the web (section "Làm mới web" of the plan of PCAR-154, NFR4, NFR5): read from the api into a
// cache tagged fleet, with the last good answer of each language when the api fails, and `null` when the web has never
// read one. cacheLife and cacheTag only run inside Next, so the test replaces them and reads which lifetime each outcome
// asked for. The api is the URL of vitest.config.ts.

const { cacheLife, cacheTag } = vi.hoisted(() => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife, cacheTag }));

const VEHICLE_TYPES_URL = 'https://api.example.test/api/v1/vehicle-types';

const FRESH_LIFE = { revalidate: 900 };
const FALLBACK_LIFE = { revalidate: 60, expire: 60 };

const english = { locale: 'en', vehicleTypes: [COMPLETE_CAR, EMPTY_CAR] };
const vietnamese = { locale: 'vi', vehicleTypes: [EMPTY_CAR] };

const byLocale = http.get(VEHICLE_TYPES_URL, ({ request }) =>
  HttpResponse.json(
    new URL(request.url).searchParams.get('locale') === 'vi' ? vietnamese : english,
  ),
);

/** A fresh module each time, so the last good answers of one test do not leak into the next. */
async function loadModule() {
  vi.resetModules();
  return import('~/lib/fleet/get-vehicle-types');
}

beforeEach(() => {
  cacheLife.mockClear();
  cacheTag.mockClear();
});

describe('fetchVehicleTypes', () => {
  test('asks the api for the vehicle types in the language', async () => {
    const asked: string[] = [];
    server.use(
      http.get(VEHICLE_TYPES_URL, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(english);
      }),
    );
    const { fetchVehicleTypes } = await loadModule();

    await expect(fetchVehicleTypes('en')).resolves.toEqual(english);
    expect(asked).toEqual(['?locale=en']);
  });

  test('rejects a body of the wrong shape, and the answer of another language', async () => {
    const { fetchVehicleTypes } = await loadModule();

    server.use(http.get(VEHICLE_TYPES_URL, () => HttpResponse.json({ locale: 'en' })));
    await expect(fetchVehicleTypes('en')).rejects.toMatchObject({ kind: 'validation' });

    server.use(http.get(VEHICLE_TYPES_URL, () => HttpResponse.json(vietnamese)));
    await expect(fetchVehicleTypes('en')).rejects.toMatchObject({ kind: 'validation' });
  });

  test('gives up when the api does not answer within the timeout', async () => {
    server.use(
      http.get(VEHICLE_TYPES_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(english);
      }),
    );
    const { fetchVehicleTypes } = await loadModule();

    await expect(fetchVehicleTypes('en', 20)).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('getVehicleTypes', () => {
  test('NFR4 returns the answer of the api, tagged fleet, for 15 minutes', async () => {
    server.use(byLocale);
    const { getVehicleTypes } = await loadModule();

    await expect(getVehicleTypes('en')).resolves.toEqual(english);
    expect(cacheTag).toHaveBeenCalledExactlyOnceWith('fleet');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test('NFR5 returns null for 60 seconds when the api has never answered', async () => {
    server.use(http.get(VEHICLE_TYPES_URL, () => HttpResponse.json({}, { status: 503 })));
    const { getVehicleTypes } = await loadModule();

    await expect(getVehicleTypes('en')).resolves.toBeNull();
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('NFR5 keeps the last good answer of each language for 60 seconds when the api fails later', async () => {
    server.use(byLocale);
    const { getVehicleTypes } = await loadModule();
    await getVehicleTypes('en');
    await getVehicleTypes('vi');
    cacheLife.mockClear();

    server.use(http.get(VEHICLE_TYPES_URL, () => HttpResponse.error()));

    await expect(getVehicleTypes('en')).resolves.toEqual(english);
    await expect(getVehicleTypes('vi')).resolves.toEqual(vietnamese);
    await expect(getVehicleTypes('ko')).resolves.toBeNull();
    expect(cacheLife.mock.calls).toEqual([[FALLBACK_LIFE], [FALLBACK_LIFE], [FALLBACK_LIFE]]);
  });
});
