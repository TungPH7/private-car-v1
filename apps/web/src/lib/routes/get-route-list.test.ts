// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { server } from '~/testing/msw/server';

// The list of routes of the web (section "Dữ liệu tuyến trên web" of the plan of PCAR-52, NFR1, NFR3, AC22): read from
// the api into a cache tagged routes, with the last good list of each language when the api fails, and `null` when the
// web has never read one. cacheLife and cacheTag only run inside Next, so the test replaces them and reads which
// lifetime each outcome asked for. The api is the URL of vitest.config.ts.

const { cacheLife, cacheTag } = vi.hoisted(() => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife, cacheTag }));

const ROUTES_URL = 'https://api.example.test/api/v1/routes';

const FRESH_LIFE = { revalidate: 900 };
const FALLBACK_LIFE = { revalidate: 60, expire: 60 };

const place = (name: string, isAirport = false) => ({
  id: `place-${name}`,
  name,
  nameEn: name,
  isAirport,
});

function listOf(locale: string, slug: string) {
  return {
    locale,
    vndPerUsd: 26_000,
    localesWithRoutes: ['en', 'vi'],
    routes: [
      {
        id: `route-${slug}`,
        slug,
        name: 'Da Nang Airport → Hoi An',
        origin: place('Da Nang Airport', true),
        destination: place('Hoi An'),
        distanceKm: 30,
        durationMinutes: 45,
        prices: [{ vehicleType: 'seat-4', vnd: 350_000 }],
        coverImage: null,
        alternates: [{ locale, slug }],
      },
    ],
  };
}

const englishList = listOf('en', 'da-nang-airport-to-hoi-an');
const vietnameseList = listOf('vi', 'san-bay-da-nang-di-hoi-an');

/** Answers each language with its list. */
const listsByLocale = http.get(ROUTES_URL, ({ request }) => {
  const locale = new URL(request.url).searchParams.get('locale');
  return HttpResponse.json(locale === 'vi' ? vietnameseList : englishList);
});

/** A fresh module each time, so the last good lists of one test do not leak into the next. */
async function loadModule() {
  vi.resetModules();
  return import('~/lib/routes/get-route-list');
}

beforeEach(() => {
  cacheLife.mockClear();
  cacheTag.mockClear();
});

describe('fetchRouteList', () => {
  test('asks the api for the routes of the language', async () => {
    const asked: string[] = [];
    server.use(
      http.get(ROUTES_URL, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(englishList);
      }),
    );
    const { fetchRouteList } = await loadModule();

    await expect(fetchRouteList('en')).resolves.toEqual(englishList);
    expect(asked).toEqual(['?locale=en']);
  });

  test('rejects a response of the wrong shape', async () => {
    server.use(http.get(ROUTES_URL, () => HttpResponse.json({ ...englishList, routes: 'none' })));
    const { fetchRouteList } = await loadModule();

    await expect(fetchRouteList('en')).rejects.toMatchObject({ kind: 'validation' });
  });

  test('rejects the list of another language', async () => {
    server.use(http.get(ROUTES_URL, () => HttpResponse.json(vietnameseList)));
    const { fetchRouteList } = await loadModule();

    await expect(fetchRouteList('en')).rejects.toMatchObject({ kind: 'validation' });
  });

  test('gives up when the api does not answer within the timeout', async () => {
    server.use(
      http.get(ROUTES_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(englishList);
      }),
    );
    const { fetchRouteList } = await loadModule();

    await expect(fetchRouteList('en', 20)).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('getRouteList', () => {
  test('returns the list of the api, tagged routes, for 15 minutes', async () => {
    server.use(listsByLocale);
    const { getRouteList } = await loadModule();

    await expect(getRouteList('en')).resolves.toEqual(englishList);
    expect(cacheTag).toHaveBeenCalledWith('routes');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test('returns null for 60 seconds when the api has never answered', async () => {
    server.use(http.get(ROUTES_URL, () => HttpResponse.json({}, { status: 503 })));
    const { getRouteList } = await loadModule();

    await expect(getRouteList('en')).resolves.toBeNull();
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('AC22 keeps the last good list for 60 seconds when the api fails later', async () => {
    server.use(listsByLocale);
    const { getRouteList } = await loadModule();
    await getRouteList('en');
    cacheLife.mockClear();

    server.use(http.get(ROUTES_URL, () => HttpResponse.error()));

    await expect(getRouteList('en')).resolves.toEqual(englishList);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('AC22 keeps the last good list when the api answers a malformed body', async () => {
    server.use(listsByLocale);
    const { getRouteList } = await loadModule();
    await getRouteList('en');

    server.use(http.get(ROUTES_URL, () => HttpResponse.json({ routes: [] })));

    await expect(getRouteList('en')).resolves.toEqual(englishList);
  });

  test('AC22 keeps the last good list when the api takes more than 2 seconds', async () => {
    server.use(listsByLocale);
    const { getRouteList } = await loadModule();
    await getRouteList('en');

    server.use(
      http.get(ROUTES_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(englishList);
      }),
    );

    await expect(getRouteList('en')).resolves.toEqual(englishList);
  }, 10_000);

  test('keeps one last good list per language, and never gives the list of another', async () => {
    server.use(listsByLocale);
    const { getRouteList } = await loadModule();
    await getRouteList('en');
    await getRouteList('vi');

    server.use(http.get(ROUTES_URL, () => HttpResponse.error()));

    await expect(getRouteList('vi')).resolves.toEqual(vietnameseList);
    await expect(getRouteList('en')).resolves.toEqual(englishList);
    await expect(getRouteList('ko')).resolves.toBeNull();
  });

  test('replaces the last good list with each new answer of the api', async () => {
    server.use(listsByLocale);
    const { getRouteList } = await loadModule();
    await getRouteList('en');
    const newer = { ...englishList, vndPerUsd: 25_500 };
    server.use(http.get(ROUTES_URL, () => HttpResponse.json(newer)));
    await getRouteList('en');

    server.use(http.get(ROUTES_URL, () => HttpResponse.error()));

    await expect(getRouteList('en')).resolves.toEqual(newer);
  });
});
