import { describe, expect, it } from 'vitest';

import { POPULAR_ROUTES_MAX, selectPopularRoutes } from '~/features/site/model/popular-routes';
import { type RouteListResponse, type RouteSummary } from '~/lib/routes/route-schema';

// Epic PCAR-52. The column "Popular routes" of the footer (USR-HOME01.16): the first five visible routes of the
// language, in the order of the admin, each with its slug and the names of its two places in the language of the page;
// none when the language has no visible route, or when the web has never read the list (AC14, AC15).

function route(index: number): RouteSummary {
  return {
    id: `route-${index}`,
    slug: `origin-${index}-to-destination-${index}`,
    name: `Origin ${index} to Destination ${index}`,
    origin: {
      id: `o-${index}`,
      name: `Origin ${index}`,
      nameEn: `Origin ${index}`,
      isAirport: false,
    },
    destination: {
      id: `d-${index}`,
      name: `Destination ${index}`,
      nameEn: `Destination ${index}`,
      isAirport: false,
    },
    distanceKm: 30,
    durationMinutes: 45,
    prices: [{ vehicleType: 'seat-4', vnd: 300_000 }],
    coverImage: null,
    alternates: [{ locale: 'en', slug: `origin-${index}-to-destination-${index}` }],
  };
}

function list(count: number): RouteListResponse {
  return {
    locale: 'en',
    vndPerUsd: 26_000,
    localesWithRoutes: count > 0 ? ['en'] : [],
    routes: Array.from({ length: count }, (_, index) => route(index + 1)),
  };
}

describe('selectPopularRoutes', () => {
  it('AC15 keeps five routes at most', () => {
    expect(POPULAR_ROUTES_MAX).toBe(5);
  });

  it('AC15 takes the first five routes, in the order of the admin, when there are more', () => {
    expect(selectPopularRoutes(list(7)).map(({ slug }) => slug)).toEqual([
      'origin-1-to-destination-1',
      'origin-2-to-destination-2',
      'origin-3-to-destination-3',
      'origin-4-to-destination-4',
      'origin-5-to-destination-5',
    ]);
  });

  it('AC15 keeps the slug and the names of the two places in the language of the page', () => {
    const vietnamese: RouteListResponse = {
      ...list(0),
      locale: 'vi',
      localesWithRoutes: ['vi'],
      routes: [
        {
          ...route(1),
          slug: 'san-bay-da-nang-di-hoi-an',
          origin: {
            id: 'p-dad',
            name: 'Sân bay Đà Nẵng',
            nameEn: 'Da Nang Airport',
            isAirport: true,
          },
          destination: { id: 'p-hoi-an', name: 'Hội An', nameEn: 'Hoi An', isAirport: false },
        },
      ],
    };

    expect(selectPopularRoutes(vietnamese)).toEqual([
      { slug: 'san-bay-da-nang-di-hoi-an', from: 'Sân bay Đà Nẵng', to: 'Hội An' },
    ]);
  });

  it('AC15 keeps every route when there are five or fewer', () => {
    expect(selectPopularRoutes(list(2))).toHaveLength(2);
  });

  it('AC14 gives no route when the language has no visible route', () => {
    expect(selectPopularRoutes(list(0))).toEqual([]);
  });

  it('AC14 gives no route when the web has never read the list', () => {
    expect(selectPopularRoutes(null)).toEqual([]);
  });
});
