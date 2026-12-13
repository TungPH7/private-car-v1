// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { server } from '~/testing/msw/server';

// The page of one route on the web (section "Dữ liệu tuyến trên web" of the plan of PCAR-52, NFR1, NFR3, AC22): read
// from the api into a cache tagged routes. `found` carries the route, `not-found` is a 404 of the api or a slug of the
// wrong format, which never reaches the api, and `null` means the web has never read the page and the api fails. The
// last good page of each `locale/slug` stays in memory, 2,000 at most. The api is the URL of vitest.config.ts.

const { cacheLife, cacheTag } = vi.hoisted(() => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife, cacheTag }));

const ROUTE_URL = 'https://api.example.test/api/v1/routes/:slug';

const FRESH_LIFE = { revalidate: 900 };
const FALLBACK_LIFE = { revalidate: 60, expire: 60 };

const place = (name: string) => ({ id: `place-${name}`, name, nameEn: name, isAirport: false });

function detailOf(locale: string, slug: string) {
  return {
    locale,
    vndPerUsd: null,
    route: {
      id: `route-${slug}`,
      slug,
      name: 'Hue → Hoi An',
      origin: place('Hue'),
      destination: place('Hoi An'),
      distanceKm: 120,
      durationMinutes: 180,
      prices: [{ vehicleType: 'seat-7', vnd: 1_500_000 }],
      coverImage: null,
      alternates: [{ locale, slug }],
      seoTitle: 'Private car from Hue to Hoi An',
      seoDescription: 'Fixed price per car.',
      intro: null,
      included: [],
      excluded: [],
      stops: [],
      airportPickup: null,
    },
  };
}

const hueToHoiAn = detailOf('en', 'hue-to-hoi-an');

/** Answers every slug with its route, in the language of the request. */
const routesBySlug = http.get(ROUTE_URL, ({ params, request }) => {
  const locale = new URL(request.url).searchParams.get('locale') ?? 'en';
  return HttpResponse.json(detailOf(locale, String(params.slug)));
});

/** A fresh module each time, so the last good pages of one test do not leak into the next. */
async function loadModule() {
  vi.resetModules();
  return import('~/lib/routes/get-route');
}

beforeEach(() => {
  cacheLife.mockClear();
  cacheTag.mockClear();
});

describe('fetchRoute', () => {
  test('asks the api for the slug in the language of the page', async () => {
    const asked: string[] = [];
    server.use(
      http.get(ROUTE_URL, ({ request }) => {
        const url = new URL(request.url);
        asked.push(`${url.pathname}${url.search}`);
        return HttpResponse.json(hueToHoiAn);
      }),
    );
    const { fetchRoute } = await loadModule();

    await expect(fetchRoute('en', 'hue-to-hoi-an')).resolves.toEqual({
      status: 'found',
      data: hueToHoiAn,
    });
    expect(asked).toEqual(['/api/v1/routes/hue-to-hoi-an?locale=en']);
  });

  test('reads a 404 of the api as not found', async () => {
    server.use(
      http.get(ROUTE_URL, () => HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 })),
    );
    const { fetchRoute } = await loadModule();

    await expect(fetchRoute('en', 'hue-to-hoi-an')).resolves.toEqual({ status: 'not-found' });
  });

  test('rejects another error of the api', async () => {
    server.use(http.get(ROUTE_URL, () => HttpResponse.json({}, { status: 500 })));
    const { fetchRoute } = await loadModule();

    await expect(fetchRoute('en', 'hue-to-hoi-an')).rejects.toMatchObject({
      kind: 'http',
      status: 500,
    });
  });

  test('rejects a response of the wrong shape', async () => {
    server.use(
      http.get(ROUTE_URL, () =>
        HttpResponse.json({ ...hueToHoiAn, route: { ...hueToHoiAn.route, prices: [] } }),
      ),
    );
    const { fetchRoute } = await loadModule();

    await expect(fetchRoute('en', 'hue-to-hoi-an')).rejects.toMatchObject({ kind: 'validation' });
  });

  test('rejects the route of another language', async () => {
    server.use(http.get(ROUTE_URL, () => HttpResponse.json(detailOf('vi', 'hue-di-hoi-an'))));
    const { fetchRoute } = await loadModule();

    await expect(fetchRoute('en', 'hue-to-hoi-an')).rejects.toMatchObject({ kind: 'validation' });
  });

  test('gives up when the api does not answer within the timeout', async () => {
    server.use(
      http.get(ROUTE_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(hueToHoiAn);
      }),
    );
    const { fetchRoute } = await loadModule();

    await expect(fetchRoute('en', 'hue-to-hoi-an', 20)).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('getRoute', () => {
  test('returns the route of the api, tagged routes, for 15 minutes', async () => {
    server.use(routesBySlug);
    const { getRoute } = await loadModule();

    await expect(getRoute('en', 'hue-to-hoi-an')).resolves.toEqual({
      status: 'found',
      data: hueToHoiAn,
    });
    expect(cacheTag).toHaveBeenCalledWith('routes');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test('returns the route under its current slug when the URL has an old one', async () => {
    server.use(http.get(ROUTE_URL, () => HttpResponse.json(hueToHoiAn)));
    const { getRoute } = await loadModule();

    await expect(getRoute('en', 'hue-hoi-an-old')).resolves.toMatchObject({
      status: 'found',
      data: { route: { slug: 'hue-to-hoi-an' } },
    });
  });

  test('returns not found for 15 minutes when the api answers 404', async () => {
    server.use(http.get(ROUTE_URL, () => HttpResponse.json({}, { status: 404 })));
    const { getRoute } = await loadModule();

    await expect(getRoute('en', 'hue-to-hoi-an')).resolves.toEqual({ status: 'not-found' });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test.each([
    ['capitals', 'Hue-To-Hoi-An'],
    ['a dot segment', '..'],
    ['an encoded slash', 'hue%2Fhoi-an'],
    ['an accented letter', 'huế-hội-an'],
    ['a slug of 101 characters', 'a'.repeat(101)],
  ])('returns not found for a slug with %s, and never calls the api', async (_case, slug) => {
    const called = vi.fn();
    server.use(
      http.get(ROUTE_URL, () => {
        called();
        return HttpResponse.json(hueToHoiAn);
      }),
    );
    const { getRoute } = await loadModule();

    await expect(getRoute('en', slug)).resolves.toEqual({ status: 'not-found' });
    expect(called).not.toHaveBeenCalled();
  });

  test('returns null for 60 seconds when the api fails and the web has never read the page', async () => {
    server.use(http.get(ROUTE_URL, () => HttpResponse.error()));
    const { getRoute } = await loadModule();

    await expect(getRoute('en', 'hue-to-hoi-an')).resolves.toBeNull();
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('AC22 keeps the last good page for 60 seconds when the api fails later', async () => {
    server.use(routesBySlug);
    const { getRoute } = await loadModule();
    await getRoute('en', 'hue-to-hoi-an');
    cacheLife.mockClear();

    server.use(http.get(ROUTE_URL, () => HttpResponse.json({}, { status: 503 })));

    await expect(getRoute('en', 'hue-to-hoi-an')).resolves.toEqual({
      status: 'found',
      data: hueToHoiAn,
    });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('AC22 keeps the last good page when the api takes more than 2 seconds', async () => {
    server.use(routesBySlug);
    const { getRoute } = await loadModule();
    await getRoute('en', 'hue-to-hoi-an');

    server.use(
      http.get(ROUTE_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(hueToHoiAn);
      }),
    );

    await expect(getRoute('en', 'hue-to-hoi-an')).resolves.toEqual({
      status: 'found',
      data: hueToHoiAn,
    });
  }, 10_000);

  test('keeps the last good page per language and slug', async () => {
    server.use(routesBySlug);
    const { getRoute } = await loadModule();
    await getRoute('en', 'hue-to-hoi-an');

    server.use(http.get(ROUTE_URL, () => HttpResponse.error()));

    await expect(getRoute('vi', 'hue-to-hoi-an')).resolves.toBeNull();
    await expect(getRoute('en', 'hoi-an-to-hue')).resolves.toBeNull();
  });

  test('forgets the last good page once the api says the route is gone', async () => {
    server.use(routesBySlug);
    const { getRoute } = await loadModule();
    await getRoute('en', 'hue-to-hoi-an');
    server.use(http.get(ROUTE_URL, () => HttpResponse.json({}, { status: 404 })));
    await getRoute('en', 'hue-to-hoi-an');

    server.use(http.get(ROUTE_URL, () => HttpResponse.error()));

    await expect(getRoute('en', 'hue-to-hoi-an')).resolves.toBeNull();
  });

  test('keeps the last good pages of the 2,000 newest routes, and drops the oldest', async () => {
    server.use(routesBySlug);
    const { getRoute } = await loadModule();
    for (let index = 0; index <= 2000; index += 1) await getRoute('en', `route-${index}`);

    server.use(http.get(ROUTE_URL, () => HttpResponse.error()));

    await expect(getRoute('en', 'route-0')).resolves.toBeNull();
    await expect(getRoute('en', 'route-1')).resolves.toMatchObject({ status: 'found' });
    await expect(getRoute('en', 'route-2000')).resolves.toMatchObject({ status: 'found' });
  }, 30_000);
});
