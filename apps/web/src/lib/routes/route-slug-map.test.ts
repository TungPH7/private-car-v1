import { describe, expect, test } from 'vitest';

import { type RouteListResponse, type RouteSummary } from '~/lib/routes/route-schema';
import {
  buildRouteSlugMap,
  buildTourSlugMap,
  NO_ROUTE_SLUGS,
  pathnameInLocale,
  type RouteSlugMap,
} from '~/lib/routes/route-slug-map';
import { type TourListResponse, type TourSummary } from '~/lib/tours/tour-schema';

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

// Epic PCAR-104. The same on the page of a tour (AC8; "Bộ chọn ngôn ngữ trên trang tour" of the plan of PCAR-104).

/** A visible tour of the list, with the published translations given. */
function tour(slug: string, alternates: TourSummary['alternates']): TourSummary {
  return {
    id: `id-${slug}`,
    slug,
    name: slug,
    startPlace: { id: 'p1', name: 'A' },
    durationMinutes: 480,
    prices: [{ vehicleType: 'seat-4', vnd: 700_000 }],
    coverImage: null,
    alternates,
  };
}

function tourList(tours: TourSummary[]): TourListResponse {
  return { locale: 'en', vndPerUsd: 26_000, localesWithTours: ['en'], tours };
}

describe('buildTourSlugMap', () => {
  test('maps the current slug of each tour to its slug in every language with a published translation', () => {
    const map = buildTourSlugMap(
      tourList([
        tour('hue-city-tour-3-sites', [
          { locale: 'en', slug: 'hue-city-tour-3-sites' },
          { locale: 'vi', slug: 'hue-city-tour-3-diem' },
        ]),
        tour('hoi-an-my-son-tour', [{ locale: 'en', slug: 'hoi-an-my-son-tour' }]),
      ]),
    );

    expect(map).toEqual({
      'hue-city-tour-3-sites': { en: 'hue-city-tour-3-sites', vi: 'hue-city-tour-3-diem' },
      'hoi-an-my-son-tour': { en: 'hoi-an-my-son-tour' },
    });
  });

  test('is empty when the web has never read the list of tours, or when the language has no visible tour', () => {
    expect(buildTourSlugMap(null)).toEqual({});
    expect(buildTourSlugMap(tourList([]))).toEqual({});
  });
});

describe('pathnameInLocale on the page of a tour', () => {
  const tourSlugs: RouteSlugMap = {
    'hue-city-tour': { en: 'hue-city-tour', ko: 'hue-city-tour-ko', fr: 'tour-de-hue' },
  };

  test('AC8 gives the page of the same tour by the slug of a language it is published in', () => {
    expect(pathnameInLocale('/day-trips/hue-city-tour', 'ko', NO_ROUTE_SLUGS, tourSlugs)).toBe(
      '/day-trips/hue-city-tour-ko',
    );
    expect(pathnameInLocale('/day-trips/hue-city-tour', 'fr', NO_ROUTE_SLUGS, tourSlugs)).toBe(
      '/day-trips/tour-de-hue',
    );
  });

  test('AC8 gives the list of day trips of a language the tour is not published in', () => {
    expect(pathnameInLocale('/day-trips/hue-city-tour', 'vi', NO_ROUTE_SLUGS, tourSlugs)).toBe(
      '/day-trips',
    );
  });

  test('gives the list of day trips for a slug the map does not know, such as the 404 of a tour', () => {
    expect(pathnameInLocale('/day-trips/no-such-tour', 'ko', NO_ROUTE_SLUGS, tourSlugs)).toBe(
      '/day-trips',
    );
    expect(pathnameInLocale('/day-trips/no-such-tour', 'ko', NO_ROUTE_SLUGS)).toBe('/day-trips');
  });

  test('keeps the list of day trips as it is, in every language', () => {
    expect(pathnameInLocale('/day-trips', 'ko', NO_ROUTE_SLUGS, tourSlugs)).toBe('/day-trips');
  });

  test('never reads the slug of a route as the slug of a tour, or the other way round', () => {
    const slugsOfRoutes: RouteSlugMap = { 'same-slug': { en: 'same-slug', ko: 'route-ko' } };
    const slugsOfTours: RouteSlugMap = { 'same-slug': { en: 'same-slug', ko: 'tour-ko' } };

    expect(pathnameInLocale('/routes/same-slug', 'ko', slugsOfRoutes, slugsOfTours)).toBe(
      '/routes/route-ko',
    );
    expect(pathnameInLocale('/day-trips/same-slug', 'ko', slugsOfRoutes, slugsOfTours)).toBe(
      '/day-trips/tour-ko',
    );
  });
});
