import type { Locale } from '~/config/i18n';
import type { LocalizedSlug, RouteListResponse } from '~/lib/routes/route-schema';
import { DAY_TRIPS_HREF } from '~/lib/tours/tour-href';
import type { TourListResponse } from '~/lib/tours/tour-schema';

/**
 * The slugs of each visible route of a language in the other languages, for the language switcher on the page of a
 * route (AC28; "Bộ chọn ngôn ngữ trên trang tuyến" of the plan of PCAR-52): the current slug of the route in the
 * language of the page → its slug in each language with a published translation, from the `alternates` of the route
 * list. A language missing from an entry has no published translation of that route. The tours have a map of their own,
 * of the same shape, for the page of a tour (AC8 of PCAR-104).
 *
 * The layout hands both to the client rows of the switcher, so they sit in the RSC payload of every page: about 3 KB
 * each after compression with 60 routes and 60 tours (NFR6). A map holds every route or tour of the language, so the
 * links stay right after each client navigation from one to another.
 */
export type RouteSlugMap = Readonly<Record<string, Readonly<Partial<Record<Locale, string>>>>>;

/** No route or no tour: the map of a language with none visible, or when the web has never read the list. */
export const NO_ROUTE_SLUGS: RouteSlugMap = Object.freeze({});

/** The path of the route list, without the language prefix (USR-ROUT01). */
const ROUTES_PATHNAME = '/routes';

/** The slug map of the routes or the tours of a list. */
function slugMapOf(
  items: readonly { readonly slug: string; readonly alternates: readonly LocalizedSlug[] }[],
): RouteSlugMap {
  if (items.length === 0) return NO_ROUTE_SLUGS;
  return Object.fromEntries(
    items.map((item) => [
      item.slug,
      Object.fromEntries(item.alternates.map(({ locale, slug }) => [locale, slug])),
    ]),
  );
}

/**
 * The map of the language switcher from the route list of the page's language. `null`, a list the web has never read,
 * counts as no route, so every page still answers 200 (NFR3).
 */
export function buildRouteSlugMap(list: RouteListResponse | null): RouteSlugMap {
  return slugMapOf(list?.routes ?? []);
}

/**
 * The map of the language switcher from the list of tours of the page's language (AC8 of PCAR-104). `null`, a list the
 * web has never read, counts as no tour, so every page still answers 200 (NFR3).
 */
export function buildTourSlugMap(list: TourListResponse | null): RouteSlugMap {
  return slugMapOf(list?.tours ?? []);
}

/** The slug of a page right under a list, such as `/routes/{slug}`: its one segment. `undefined` for any other page. */
function slugUnder(pathname: string, listPathname: string): string | undefined {
  if (!pathname.startsWith(`${listPathname}/`)) return undefined;
  const slug = pathname.slice(listPathname.length + 1);
  return slug === '' || slug.includes('/') ? undefined : slug;
}

/**
 * The path, without the language prefix, that the row of a language links to from the page at `pathname` (as the
 * `usePathname` of next-intl gives it). On the page of a route, the page of the same route by its slug in that language
 * when it is published there, or else the route list of that language instead of a 404 (AC28); a slug the map does not
 * know, such as the 404 of an unknown route, also gives the route list. On the page of a tour, the same with the tours
 * and the list of day trips (AC8 of PCAR-104). Any other page keeps its path (AC12).
 */
export function pathnameInLocale(
  pathname: string,
  locale: Locale,
  routeSlugs: RouteSlugMap,
  tourSlugs: RouteSlugMap = NO_ROUTE_SLUGS,
): string {
  const sections = [
    [ROUTES_PATHNAME, routeSlugs],
    [DAY_TRIPS_HREF, tourSlugs],
  ] as const;
  for (const [listPathname, slugMap] of sections) {
    const slug = slugUnder(pathname, listPathname);
    if (slug === undefined) continue;
    const slugs = Object.hasOwn(slugMap, slug) ? slugMap[slug] : undefined;
    const slugInLocale =
      slugs !== undefined && Object.hasOwn(slugs, locale) ? slugs[locale] : undefined;
    return slugInLocale === undefined ? listPathname : `${listPathname}/${slugInLocale}`;
  }
  return pathname;
}
