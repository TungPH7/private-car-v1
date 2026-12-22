/** The logical href of the list of day trips, under the prefix of each language (USR-TRIP01 of Epic PCAR-104). */
export const DAY_TRIPS_HREF = '/day-trips';

/** The logical href of the page of the hourly car hire (USR-TRIP03). */
export const HOURLY_CAR_HIRE_HREF = '/hourly-car-hire';

/** The logical href of the page of a tour in one language, by its slug there (USR-TRIP02). */
export function tourHref(slug: string): string {
  return `${DAY_TRIPS_HREF}/${slug}`;
}
