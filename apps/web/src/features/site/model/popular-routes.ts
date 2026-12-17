import { type RouteListResponse } from '~/lib/routes/route-schema';

/** How many routes the column "Popular routes" of the footer shows at most (USR-HOME01.16; AC15). */
export const POPULAR_ROUTES_MAX = 5;

/** A link of the column: the slug of the route and the names of its two places, in the language of the page. */
export interface PopularRoute {
  readonly slug: string;
  readonly from: string;
  readonly to: string;
}

/**
 * The routes of the column "Popular routes" (USR-HOME01.16): the first {@link POPULAR_ROUTES_MAX} visible routes of the
 * language, in the order of the admin (AC15). None when the language has no visible route, or when the web has never
 * read the list (`null`), so the footer has no column at all (AC14, NFR3). Only what the links need goes to the footer.
 */
export function selectPopularRoutes(list: RouteListResponse | null): PopularRoute[] {
  if (list === null) return [];
  return list.routes.slice(0, POPULAR_ROUTES_MAX).map((route) => ({
    slug: route.slug,
    from: route.origin.name,
    to: route.destination.name,
  }));
}
