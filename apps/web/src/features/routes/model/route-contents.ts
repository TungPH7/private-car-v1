import { type RouteSectionId } from '~/features/routes/components/route-section';
import { type RouteDetail, type RouteSummary } from '~/lib/routes/route-schema';

/** What of a route decides which sections its page has. */
export type RouteContentsSource = Pick<
  RouteDetail,
  'origin' | 'included' | 'excluded' | 'stops' | 'airportPickup'
>;

/**
 * The sections of the page of a route, in the order of the page: the rows of its list of sections (USR-ROUT02.22 of
 * PCAR-140; AC9, AC10). A section is there under the condition its block shows itself: `RouteIncluded`,
 * `AirportPickup`, `RouteJourney` and `MoreRoutes`. The prices are always there. The way back has no row.
 */
export function routeContents(
  route: RouteContentsSource,
  moreRoutes: readonly RouteSummary[],
): RouteSectionId[] {
  const sections: readonly [RouteSectionId, boolean][] = [
    ['prices', true],
    ['included', route.included.length > 0 || route.excluded.length > 0],
    ['airport', route.origin.isAirport && route.airportPickup !== null],
    ['stops', route.stops.length > 0],
    ['more', moreRoutes.length > 0],
  ];
  return sections.filter(([, onPage]) => onPage).map(([id]) => id);
}
