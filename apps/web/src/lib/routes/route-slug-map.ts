import type { Locale } from '~/config/i18n';
import type { RouteListResponse } from '~/lib/routes/route-schema';

/**
 * The slugs of each visible route of a language in the other languages, for the language switcher on the page of a
 * route (AC28; "Bộ chọn ngôn ngữ trên trang tuyến" of the plan of PCAR-52): the current slug of the route in the
 * language of the page → its slug in each language with a published translation, from the `alternates` of the route
 * list. A language missing from an entry has no published translation of that route.
 *
 * The layout hands it to the client rows of the switcher, so it sits in the RSC payload of every page: about 3 KB after
 * compression with 60 routes (NFR6). It holds every route of the language, so the links stay right after each client
 * navigation from one route to another.
 */
export type RouteSlugMap = Readonly<Record<string, Readonly<Partial<Record<Locale, string>>>>>;

/** No route: the map of a language with no visible route, or when the web has never read the route list. */
export const NO_ROUTE_SLUGS: RouteSlugMap = Object.freeze({});

/** The path of the route list, without the language prefix (USR-ROUT01). */
const ROUTES_PATHNAME = '/routes';

/** The path of the page of a route, without the language prefix (USR-ROUT02): its one segment is the slug. */
const ROUTE_PAGE_PATHNAME = /^\/routes\/([^/]+)$/;

/**
 * The map of the language switcher from the route list of the page's language. `null`, a list the web has never read,
 * counts as no route, so every page still answers 200 (NFR3).
 */
export function buildRouteSlugMap(list: RouteListResponse | null): RouteSlugMap {
  if (list === null || list.routes.length === 0) return NO_ROUTE_SLUGS;
  return Object.fromEntries(
    list.routes.map((route) => [
      route.slug,
      Object.fromEntries(route.alternates.map(({ locale, slug }) => [locale, slug])),
    ]),
  );
}

/**
 * The path, without the language prefix, that the row of a language links to from the page at `pathname` (as the
 * `usePathname` of next-intl gives it). On the page of a route, the page of the same route by its slug in that language
 * when it is published there, or else the route list of that language instead of a 404 (AC28); a slug the map does not
 * know, such as the 404 of an unknown route, also gives the route list. Any other page keeps its path (AC12).
 */
export function pathnameInLocale(
  pathname: string,
  locale: Locale,
  routeSlugs: RouteSlugMap,
): string {
  const match = ROUTE_PAGE_PATHNAME.exec(pathname);
  if (match === null) return pathname;
  const slug = match[1] ?? '';
  const slugs = Object.hasOwn(routeSlugs, slug) ? routeSlugs[slug] : undefined;
  const slugInLocale =
    slugs !== undefined && Object.hasOwn(slugs, locale) ? slugs[locale] : undefined;
  return slugInLocale === undefined ? ROUTES_PATHNAME : `${ROUTES_PATHNAME}/${slugInLocale}`;
}
