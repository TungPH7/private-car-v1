import { describe, expect, test } from 'vitest';

import { type RouteListResponse, type RouteSummary } from '~/lib/routes/route-schema';
import {
  buildRouteSlugMap,
  NO_ROUTE_SLUGS,
  pathnameInLocale,
  type RouteSlugMap,
} from '~/lib/routes/route-slug-map';

// The language switcher on the page of a route (AC28; "Bộ chọn ngôn ngữ trên trang tuyến" of the plan of PCAR-52): the
// map the layout builds from the route list of the page's language, and the page each language of the switcher links to.

/** A visible route of the list, with the published translations given. */
function route(slug: string, alternates: RouteSummary['alternates']): RouteSummary {
  return {
    id: `id-${slug}`,
    slug,
    name: slug,
    origin: { id: 'p1', name: 'A', nameEn: 'A', isAirport: false },
    destination: { id: 'p2', name: 'B', nameEn: 'B', isAirport: false },
    distanceKm: 30,
    durationMinutes: 60,
    prices: [{ vehicleType: 'seat-4', vnd: 1_200_000 }],
    coverImage: null,
    alternates,
  };
}

function list(routes: RouteSummary[]): RouteListResponse {
  return { locale: 'en', vndPerUsd: 26_000, localesWithRoutes: ['en'], routes };
}

describe('buildRouteSlugMap', () => {
  test('maps the current slug of each route to its slug in every language with a published translation', () => {
    const map = buildRouteSlugMap(
      list([
        route('da-nang-to-hoi-an', [
          { locale: 'en', slug: 'da-nang-to-hoi-an' },
          { locale: 'vi', slug: 'da-nang-di-hoi-an' },
          { locale: 'ko', slug: 'da-nang-to-hoi-an' },
          { locale: 'fr', slug: 'da-nang-a-hoi-an' },
        ]),
        route('hoi-an-to-hue', [
          { locale: 'en', slug: 'hoi-an-to-hue' },
          { locale: 'ko', slug: 'hoi-an-to-hue' },
        ]),
      ]),
    );

    expect(map).toEqual({
      'da-nang-to-hoi-an': {
        en: 'da-nang-to-hoi-an',
        vi: 'da-nang-di-hoi-an',
        ko: 'da-nang-to-hoi-an',
        fr: 'da-nang-a-hoi-an',
      },
      'hoi-an-to-hue': { en: 'hoi-an-to-hue', ko: 'hoi-an-to-hue' },
    });
  });

  test('is empty when the web has never read the route list', () => {
    expect(buildRouteSlugMap(null)).toEqual({});
  });

  test('is empty when the language has no visible route', () => {
    expect(buildRouteSlugMap(list([]))).toEqual({});
  });
});

describe('pathnameInLocale', () => {
  const routeSlugs: RouteSlugMap = {
    'hoi-an-to-hue': { en: 'hoi-an-to-hue', ko: 'hoi-an-to-hue-ko', fr: 'hoi-an-a-hue' },
  };

  test('AC28 on the page of a route, gives the page of the same route by the slug of a language it is published in', () => {
    expect(pathnameInLocale('/routes/hoi-an-to-hue', 'ko', routeSlugs)).toBe(
      '/routes/hoi-an-to-hue-ko',
    );
    expect(pathnameInLocale('/routes/hoi-an-to-hue', 'fr', routeSlugs)).toBe(
      '/routes/hoi-an-a-hue',
    );
  });

  test('AC28 on the page of a route, gives the route list of a language the route is not published in', () => {
    expect(pathnameInLocale('/routes/hoi-an-to-hue', 'vi', routeSlugs)).toBe('/routes');
  });

  test('keeps the page itself for the language of the page', () => {
    expect(pathnameInLocale('/routes/hoi-an-to-hue', 'en', routeSlugs)).toBe(
      '/routes/hoi-an-to-hue',
    );
  });

  test('gives the route list of every language for a slug the map does not know, such as the 404 of a route', () => {
    expect(pathnameInLocale('/routes/no-such-route', 'en', routeSlugs)).toBe('/routes');
    expect(pathnameInLocale('/routes/no-such-route', 'ko', NO_ROUTE_SLUGS)).toBe('/routes');
  });

  test('keeps any other page as it is, in every language', () => {
    expect(pathnameInLocale('/', 'ko', routeSlugs)).toBe('/');
    expect(pathnameInLocale('/routes', 'vi', routeSlugs)).toBe('/routes');
    expect(pathnameInLocale('/about', 'fr', routeSlugs)).toBe('/about');
    expect(pathnameInLocale('/routes/hoi-an-to-hue/extra', 'ko', routeSlugs)).toBe(
      '/routes/hoi-an-to-hue/extra',
    );
  });

  test('does not read a key the map inherits, such as the constructor of an object', () => {
    expect(pathnameInLocale('/routes/constructor', 'ko', NO_ROUTE_SLUGS)).toBe('/routes');
  });
});
