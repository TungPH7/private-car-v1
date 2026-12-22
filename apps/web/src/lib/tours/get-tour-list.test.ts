// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { server } from '~/testing/msw/server';

// Epic PCAR-104. The list of day trips of the web (section "Dữ liệu tour trên web" of the plan, NFR1, NFR3): read from
// the api into a cache tagged routes, with the last good list of each language when the api fails, and `null` when the
// web has never read one. cacheLife and cacheTag only run inside Next, so the test replaces them and reads which
// lifetime each outcome asked for. The api is the URL of vitest.config.ts.

const { cacheLife, cacheTag } = vi.hoisted(() => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife, cacheTag }));

const TOURS_URL = 'https://api.example.test/api/v1/tours';

const FRESH_LIFE = { revalidate: 900 };
const FALLBACK_LIFE = { revalidate: 60, expire: 60 };

function listOf(locale: string, slug: string, name: string) {
  return {
    locale,
    vndPerUsd: 26_000,
    localesWithTours: ['en', 'vi'],
    tours: [
      {
        id: 'tour-hue-city-tour-3',
        slug,
        name,
        startPlace: { id: 'place-hue', name: locale === 'vi' ? 'Huế' : 'Hue' },
        durationMinutes: 480,
        prices: [{ vehicleType: 'seat-4', vnd: 700_000 }],
        coverImage: null,
        alternates: [{ locale, slug }],
      },
    ],
  };
}

const englishList = listOf('en', 'hue-city-tour-3-sites', 'Hue City Tour – 3 Sites');
const vietnameseList = listOf('vi', 'hue-city-tour-3-diem', 'Huế City Tour – 3 điểm');

/** Answers each language with its list. */
const listsByLocale = http.get(TOURS_URL, ({ request }) => {
  const locale = new URL(request.url).searchParams.get('locale');
  return HttpResponse.json(locale === 'vi' ? vietnameseList : englishList);
});

/** A fresh module each time, so the last good lists of one test do not leak into the next. */
async function loadModule() {
  vi.resetModules();
  return import('~/lib/tours/get-tour-list');
}

beforeEach(() => {
  cacheLife.mockClear();
  cacheTag.mockClear();
});

describe('fetchTourList', () => {
  test('asks the api for the tours of the language', async () => {
    const asked: string[] = [];
    server.use(
      http.get(TOURS_URL, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(englishList);
      }),
    );
    const { fetchTourList } = await loadModule();

    await expect(fetchTourList('en')).resolves.toEqual(englishList);
    expect(asked).toEqual(['?locale=en']);
  });

  test('rejects a response of the wrong shape', async () => {
    server.use(http.get(TOURS_URL, () => HttpResponse.json({ ...englishList, tours: 'none' })));
    const { fetchTourList } = await loadModule();

    await expect(fetchTourList('en')).rejects.toMatchObject({ kind: 'validation' });
  });

  test('rejects the list of another language', async () => {
    server.use(http.get(TOURS_URL, () => HttpResponse.json(vietnameseList)));
    const { fetchTourList } = await loadModule();

    await expect(fetchTourList('en')).rejects.toMatchObject({ kind: 'validation' });
  });

  test('gives up when the api does not answer within the timeout', async () => {
    server.use(
      http.get(TOURS_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(englishList);
      }),
    );
    const { fetchTourList } = await loadModule();

    await expect(fetchTourList('en', 20)).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('getTourList', () => {
  test('NFR1 returns the list of the api, tagged routes, for 15 minutes', async () => {
    server.use(listsByLocale);
    const { getTourList } = await loadModule();

    await expect(getTourList('en')).resolves.toEqual(englishList);
    expect(cacheTag).toHaveBeenCalledWith('routes');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test('NFR3 returns null for 60 seconds when the api has never answered', async () => {
    server.use(http.get(TOURS_URL, () => HttpResponse.json({}, { status: 503 })));
    const { getTourList } = await loadModule();

    await expect(getTourList('en')).resolves.toBeNull();
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('NFR3 keeps the last good list for 60 seconds when the api fails later', async () => {
    server.use(listsByLocale);
    const { getTourList } = await loadModule();
    await getTourList('en');
    cacheLife.mockClear();

    server.use(http.get(TOURS_URL, () => HttpResponse.error()));

    await expect(getTourList('en')).resolves.toEqual(englishList);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('NFR3 keeps the last good list when the api answers a malformed body', async () => {
    server.use(listsByLocale);
    const { getTourList } = await loadModule();
    await getTourList('en');

    server.use(http.get(TOURS_URL, () => HttpResponse.json({ tours: [] })));

    await expect(getTourList('en')).resolves.toEqual(englishList);
  });

  test('NFR3 keeps the last good list when the api takes more than 2 seconds', async () => {
    server.use(listsByLocale);
    const { getTourList } = await loadModule();
    await getTourList('en');

    server.use(
      http.get(TOURS_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(englishList);
      }),
    );

    await expect(getTourList('en')).resolves.toEqual(englishList);
  }, 10_000);

  test('NFR3 keeps one last good list per language, and never gives the list of another', async () => {
    server.use(listsByLocale);
    const { getTourList } = await loadModule();
    await getTourList('en');
    await getTourList('vi');

    server.use(http.get(TOURS_URL, () => HttpResponse.error()));

    await expect(getTourList('vi')).resolves.toEqual(vietnameseList);
    await expect(getTourList('en')).resolves.toEqual(englishList);
    await expect(getTourList('ko')).resolves.toBeNull();
  });

  test('NFR3 replaces the last good list with each new answer of the api', async () => {
    server.use(listsByLocale);
    const { getTourList } = await loadModule();
    await getTourList('en');
    const newer = { ...englishList, vndPerUsd: 25_500 };
    server.use(http.get(TOURS_URL, () => HttpResponse.json(newer)));
    await getTourList('en');

    server.use(http.get(TOURS_URL, () => HttpResponse.error()));

    await expect(getTourList('en')).resolves.toEqual(newer);
  });
});
