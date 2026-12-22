// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { server } from '~/testing/msw/server';

// Epic PCAR-104. The page of one day trip on the web (section "Dữ liệu tour trên web" of the plan, NFR1, NFR3): read
// from the api into a cache tagged routes. `found` carries the tour, `not-found` is a 404 of the api or a slug of the
// wrong format, which never reaches the api, and `null` means the web has never read the page and the api fails. The
// last good page of each `locale/slug` stays in memory, 2,000 at most. The api is the URL of vitest.config.ts.

const { cacheLife, cacheTag } = vi.hoisted(() => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife, cacheTag }));

const TOUR_URL = 'https://api.example.test/api/v1/tours/:slug';

const FRESH_LIFE = { revalidate: 900 };
const FALLBACK_LIFE = { revalidate: 60, expire: 60 };

function detailOf(locale: string, slug: string) {
  return {
    locale,
    vndPerUsd: null,
    tour: {
      id: `tour-${slug}`,
      slug,
      name: 'Hue City Tour – 3 Sites',
      startPlace: { id: 'place-hue', name: 'Hue' },
      durationMinutes: 480,
      prices: [{ vehicleType: 'seat-7', vnd: 1_500_000 }],
      coverImage: null,
      alternates: [{ locale, slug }],
      nameEn: 'Hue City Tour – 3 Sites',
      seoTitle: 'Hue City Tour, 3 Sites by Private Car',
      seoDescription: 'Fixed price per car.',
      intro: null,
      included: [],
      excluded: [],
      itinerary: [{ kind: 'TEXT', time: '12:00', text: 'Lunch' }],
    },
  };
}

const hueCityTour = detailOf('en', 'hue-city-tour-3-sites');

/** Answers every slug with its tour, in the language of the request. */
const toursBySlug = http.get(TOUR_URL, ({ params, request }) => {
  const locale = new URL(request.url).searchParams.get('locale') ?? 'en';
  return HttpResponse.json(detailOf(locale, String(params.slug)));
});

/** A fresh module each time, so the last good pages of one test do not leak into the next. */
async function loadModule() {
  vi.resetModules();
  return import('~/lib/tours/get-tour');
}

beforeEach(() => {
  cacheLife.mockClear();
  cacheTag.mockClear();
});

describe('fetchTour', () => {
  test('asks the api for the slug in the language of the page', async () => {
    const asked: string[] = [];
    server.use(
      http.get(TOUR_URL, ({ request }) => {
        const url = new URL(request.url);
        asked.push(`${url.pathname}${url.search}`);
        return HttpResponse.json(hueCityTour);
      }),
    );
    const { fetchTour } = await loadModule();

    await expect(fetchTour('en', 'hue-city-tour-3-sites')).resolves.toEqual({
      status: 'found',
      data: hueCityTour,
    });
    expect(asked).toEqual(['/api/v1/tours/hue-city-tour-3-sites?locale=en']);
  });

  test('reads a 404 of the api as not found', async () => {
    server.use(
      http.get(TOUR_URL, () => HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 })),
    );
    const { fetchTour } = await loadModule();

    await expect(fetchTour('en', 'hue-city-tour-3-sites')).resolves.toEqual({
      status: 'not-found',
    });
  });

  test('rejects another error of the api', async () => {
    server.use(http.get(TOUR_URL, () => HttpResponse.json({}, { status: 500 })));
    const { fetchTour } = await loadModule();

    await expect(fetchTour('en', 'hue-city-tour-3-sites')).rejects.toMatchObject({
      kind: 'http',
      status: 500,
    });
  });

  test('rejects a response of the wrong shape', async () => {
    server.use(
      http.get(TOUR_URL, () =>
        HttpResponse.json({ ...hueCityTour, tour: { ...hueCityTour.tour, prices: [] } }),
      ),
    );
    const { fetchTour } = await loadModule();

    await expect(fetchTour('en', 'hue-city-tour-3-sites')).rejects.toMatchObject({
      kind: 'validation',
    });
  });

  test('rejects the tour of another language', async () => {
    server.use(http.get(TOUR_URL, () => HttpResponse.json(detailOf('vi', 'hue-city-tour-3-diem'))));
    const { fetchTour } = await loadModule();

    await expect(fetchTour('en', 'hue-city-tour-3-sites')).rejects.toMatchObject({
      kind: 'validation',
    });
  });

  test('gives up when the api does not answer within the timeout', async () => {
    server.use(
      http.get(TOUR_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(hueCityTour);
      }),
    );
    const { fetchTour } = await loadModule();

    await expect(fetchTour('en', 'hue-city-tour-3-sites', 20)).rejects.toMatchObject({
      kind: 'network',
    });
  });
});

describe('getTour', () => {
  test('returns the tour of the api, tagged routes, for 15 minutes', async () => {
    server.use(toursBySlug);
    const { getTour } = await loadModule();

    await expect(getTour('en', 'hue-city-tour-3-sites')).resolves.toEqual({
      status: 'found',
      data: hueCityTour,
    });
    expect(cacheTag).toHaveBeenCalledWith('routes');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test('returns the tour under its current slug when the URL has an old one', async () => {
    server.use(http.get(TOUR_URL, () => HttpResponse.json(hueCityTour)));
    const { getTour } = await loadModule();

    await expect(getTour('en', 'hue-city-tour-old')).resolves.toMatchObject({
      status: 'found',
      data: { tour: { slug: 'hue-city-tour-3-sites' } },
    });
  });

  test('returns not found for 15 minutes when the api answers 404', async () => {
    server.use(http.get(TOUR_URL, () => HttpResponse.json({}, { status: 404 })));
    const { getTour } = await loadModule();

    await expect(getTour('en', 'hue-city-tour-3-sites')).resolves.toEqual({ status: 'not-found' });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test.each([
    ['capitals', 'Hue-City-Tour'],
    ['a dot segment', '..'],
    ['an encoded slash', 'hue%2Ftour'],
    ['an accented letter', 'huế-tour'],
    ['a slug of 101 characters', 'a'.repeat(101)],
  ])('returns not found for a slug with %s, and never calls the api', async (_case, slug) => {
    const called = vi.fn();
    server.use(
      http.get(TOUR_URL, () => {
        called();
        return HttpResponse.json(hueCityTour);
      }),
    );
    const { getTour } = await loadModule();

    await expect(getTour('en', slug)).resolves.toEqual({ status: 'not-found' });
    expect(called).not.toHaveBeenCalled();
  });

  test('returns null for 60 seconds when the api fails and the web has never read the page', async () => {
    server.use(http.get(TOUR_URL, () => HttpResponse.error()));
    const { getTour } = await loadModule();

    await expect(getTour('en', 'hue-city-tour-3-sites')).resolves.toBeNull();
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('NFR3 keeps the last good page for 60 seconds when the api fails later', async () => {
    server.use(toursBySlug);
    const { getTour } = await loadModule();
    await getTour('en', 'hue-city-tour-3-sites');
    cacheLife.mockClear();

    server.use(http.get(TOUR_URL, () => HttpResponse.json({}, { status: 503 })));

    await expect(getTour('en', 'hue-city-tour-3-sites')).resolves.toEqual({
      status: 'found',
      data: hueCityTour,
    });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('NFR3 keeps the last good page when the api takes more than 2 seconds', async () => {
    server.use(toursBySlug);
    const { getTour } = await loadModule();
    await getTour('en', 'hue-city-tour-3-sites');

    server.use(
      http.get(TOUR_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(hueCityTour);
      }),
    );

    await expect(getTour('en', 'hue-city-tour-3-sites')).resolves.toEqual({
      status: 'found',
      data: hueCityTour,
    });
  }, 10_000);

  test('keeps the last good page per language and slug', async () => {
    server.use(toursBySlug);
    const { getTour } = await loadModule();
    await getTour('en', 'hue-city-tour-3-sites');

    server.use(http.get(TOUR_URL, () => HttpResponse.error()));

    await expect(getTour('vi', 'hue-city-tour-3-sites')).resolves.toBeNull();
    await expect(getTour('en', 'hue-dmz-tour')).resolves.toBeNull();
  });

  test('forgets the last good page once the api says the tour is gone', async () => {
    server.use(toursBySlug);
    const { getTour } = await loadModule();
    await getTour('en', 'hue-city-tour-3-sites');
    server.use(http.get(TOUR_URL, () => HttpResponse.json({}, { status: 404 })));
    await getTour('en', 'hue-city-tour-3-sites');

    server.use(http.get(TOUR_URL, () => HttpResponse.error()));

    await expect(getTour('en', 'hue-city-tour-3-sites')).resolves.toBeNull();
  });

  test('keeps the last good pages of the 2,000 newest tours, and drops the oldest', async () => {
    server.use(toursBySlug);
    const { getTour } = await loadModule();
    for (let index = 0; index <= 2000; index += 1) await getTour('en', `tour-${index}`);

    server.use(http.get(TOUR_URL, () => HttpResponse.error()));

    await expect(getTour('en', 'tour-0')).resolves.toBeNull();
    await expect(getTour('en', 'tour-1')).resolves.toMatchObject({ status: 'found' });
    await expect(getTour('en', 'tour-2000')).resolves.toMatchObject({ status: 'found' });
  }, 30_000);
});
