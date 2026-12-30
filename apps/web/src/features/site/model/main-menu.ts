import { CARS_HREF, DRIVERS_HREF } from '~/lib/fleet/fleet-href';
import { DAY_TRIPS_HREF, HOURLY_CAR_HIRE_HREF } from '~/lib/tours/tour-href';

/**
 * The main menu of the web (USR-HOME01.3 in the bar from 900px, USR-HOME01.30 in the mobile menu). It shows an item
 * only once its page exists (AC6 of PCAR-8): "Routes", linked to the route list (AC15 of PCAR-52), then "Day trips",
 * linked to the list of day trips (AC3 of PCAR-104), then "Cars" and "Drivers" (AC9 of PCAR-154). Reviews and Travel
 * guide come with their own Epics.
 */
export interface MainMenuItem {
  /** The key of its text in the `Header` messages. */
  readonly key: 'routes' | 'dayTrips' | 'cars' | 'drivers';
  /** The path of its page, without the language prefix. */
  readonly pathname: string;
  /** The paths of other pages that belong to the item, without the language prefix. */
  readonly relatedPathnames?: readonly string[];
}

export const MAIN_MENU_ITEMS: readonly MainMenuItem[] = [
  { key: 'routes', pathname: '/routes' },
  { key: 'dayTrips', pathname: DAY_TRIPS_HREF, relatedPathnames: [HOURLY_CAR_HIRE_HREF] },
  { key: 'cars', pathname: CARS_HREF },
  { key: 'drivers', pathname: DRIVERS_HREF },
];

/**
 * Whether the page at `pathname` (without the language prefix, as the `usePathname` of next-intl gives it) belongs to
 * a menu item: the page of the item itself, a related page such as the hourly car hire of "Day trips", and every page
 * under them, such as the page of a route under the route list (AC15 of PCAR-52, AC3 of PCAR-104).
 */
export function isCurrentMenuItem(pathname: string, item: MainMenuItem): boolean {
  return [item.pathname, ...(item.relatedPathnames ?? [])].some(
    (itemPathname) => pathname === itemPathname || pathname.startsWith(`${itemPathname}/`),
  );
}
