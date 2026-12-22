import { describe, expect, it } from 'vitest';

import { selectPopularDayTrips } from '~/features/site/model/popular-day-trips';
import { type TourListResponse, type TourSummary } from '~/lib/tours/tour-schema';

// Epic PCAR-104. The column "Popular day trips" of the footer (USR-HOME01.31): the first five visible tours of the
// language, in the order of the admin, each with its slug and its name in the language of the page (AC3); none when the
// language has no visible tour, or when the web has never read the list (AC2, NFR3).

function tour(index: number): TourSummary {
  return {
    id: `tour-${index}`,
    slug: `tour-slug-${index}`,
    name: `Tour ${index}`,
    startPlace: { id: 'p-hue', name: 'Hue' },
    durationMinutes: 480,
    prices: [{ vehicleType: 'seat-4', vnd: 700_000 }],
    coverImage: null,
    alternates: [{ locale: 'en', slug: `tour-slug-${index}` }],
  };
}

function list(count: number): TourListResponse {
  return {
    locale: 'en',
    vndPerUsd: 26_000,
    localesWithTours: count > 0 ? ['en'] : [],
    tours: Array.from({ length: count }, (_, index) => tour(index + 1)),
  };
}

describe('selectPopularDayTrips', () => {
  it('AC3 takes the first five tours, in the order of the admin, when there are more', () => {
    expect(selectPopularDayTrips(list(7)).map(({ slug }) => slug)).toEqual([
      'tour-slug-1',
      'tour-slug-2',
      'tour-slug-3',
      'tour-slug-4',
      'tour-slug-5',
    ]);
  });

  it('AC3 keeps every tour when there are five or fewer, each with its slug and its name only', () => {
    expect(selectPopularDayTrips(list(2))).toEqual([
      { slug: 'tour-slug-1', name: 'Tour 1' },
      { slug: 'tour-slug-2', name: 'Tour 2' },
    ]);
  });

  it('AC2 gives no tour when the language has no visible tour', () => {
    expect(selectPopularDayTrips(list(0))).toEqual([]);
  });

  it('AC2 gives no tour when the web has never read the list', () => {
    expect(selectPopularDayTrips(null)).toEqual([]);
  });
});
