import { type RouteSummary } from '~/lib/routes/route-schema';

/**
 * The links at the end of a route page (USR-ROUT02.17, .18; AC20), from the visible routes of the same language in the
 * order of the admin (`getRouteList`), as the plan of PCAR-52 says: the api of one route does not repeat them. Both
 * compare places and routes by their ids, never by their names or slugs, since the slug of the URL may be an old one.
 */

/** How many other routes from the same origin the end of a route page shows at most (AC20). */
export const MORE_ROUTES_MAX = 3;

/** The route of the way back, from the destination to the origin, or `null` when it does not show in the language. */
export function findReturnTrip(
  routes: readonly RouteSummary[],
  route: RouteSummary,
): RouteSummary | null {
  return (
    routes.find(
      (other) =>
        other.origin.id === route.destination.id && other.destination.id === route.origin.id,
    ) ?? null
  );
}

/** The first {@link MORE_ROUTES_MAX} other routes from the origin of the route, in the order of the admin. */
export function findMoreRoutes(
  routes: readonly RouteSummary[],
  route: RouteSummary,
): RouteSummary[] {
  return routes
    .filter((other) => other.id !== route.id && other.origin.id === route.origin.id)
    .slice(0, MORE_ROUTES_MAX);
}
