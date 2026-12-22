import { type TourListResponse } from '~/lib/tours/tour-schema';

/** How many tours the column "Popular day trips" of the footer shows at most (USR-HOME01.31; AC3). */
const POPULAR_DAY_TRIPS_MAX = 5;

/** A link of the column: the slug and the name of the tour, in the language of the page. */
export interface PopularDayTrip {
  readonly slug: string;
  readonly name: string;
}

/**
 * The tours of the column "Popular day trips" (USR-HOME01.31): the first {@link POPULAR_DAY_TRIPS_MAX} visible tours of
 * the language, in the order of the admin (AC3). None when the language has no visible tour, or when the web has never
 * read the list (`null`), so the footer has no column at all (AC2, NFR3). Only what the links need goes to the footer.
 */
export function selectPopularDayTrips(list: TourListResponse | null): PopularDayTrip[] {
  if (list === null) return [];
  return list.tours.slice(0, POPULAR_DAY_TRIPS_MAX).map(({ slug, name }) => ({ slug, name }));
}
