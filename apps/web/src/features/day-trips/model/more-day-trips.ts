import { type TourSummary } from '~/lib/tours/tour-schema';

/** How many other day trips from the same city the end of a tour page shows at most (USR-TRIP02.26; AC21). */
export const MORE_DAY_TRIPS_MAX = 3;

/**
 * The day trips under "More day trips from {city}" (USR-TRIP02.26; AC21 of Epic PCAR-104): the first
 * {@link MORE_DAY_TRIPS_MAX} other tours of the list that start in the city of the tour of the page, in the order of the
 * admin. The list is `getTourList` of the language of the page, already in the cache of the web, so the block adds no
 * call to the api (NFR1). Tours and cities are compared by their ids, never by their slugs or names.
 */
export function findMoreDayTrips(
  tours: readonly TourSummary[],
  tour: Pick<TourSummary, 'id' | 'startPlace'>,
): TourSummary[] {
  return tours
    .filter((other) => other.id !== tour.id && other.startPlace.id === tour.startPlace.id)
    .slice(0, MORE_DAY_TRIPS_MAX);
}
