import { type MetadataRoute } from 'next';
import { connection } from 'next/server';

import { type Locale, locales } from '~/config/i18n';
import { getRouteList } from '~/lib/routes/get-route-list';
import { type RouteListResponse } from '~/lib/routes/route-schema';
import {
  hreflangAlternates,
  languageAlternates,
  localizedUrl,
  type VersionsByLocale,
} from '~/lib/seo/alternates';
import { absoluteUrl } from '~/lib/seo/site-url';
import { getTourList } from '~/lib/tours/get-tour-list';
import { type TourListResponse } from '~/lib/tours/tour-schema';

/** The logical hrefs of the pages that answer 200 and are indexed in every language: the home page. */
const INDEXED_HREFS = ['/'];

/** The logical href of the route list (USR-ROUT01). */
const ROUTES_HREF = '/routes';

/** The logical href of the list of day trips (USR-TRIP01 of Epic PCAR-104). */
const DAY_TRIPS_HREF = '/day-trips';

/** The logical href of the page of a route in one language, by its current slug there (USR-ROUT02). */
function routeHref(slug: string): string {
  return `${ROUTES_HREF}/${slug}`;
}

type SitemapEntry = MetadataRoute.Sitemap[number];

/** The six versions of a page and `x-default` to `/en`, keyed by hreflang, as absolute URLs. */
function absoluteLanguageAlternates(href: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(languageAlternates(href)).map(([hreflang, path]) => [
      hreflang,
      absoluteUrl(path),
    ]),
  );
}

/** One `<url>` for each version of a page, each with the `xhtml:link` of every version, itself included. */
function entriesOf(versions: VersionsByLocale): SitemapEntry[] {
  const languages = hreflangAlternates(versions);
  return locales.flatMap((locale) => {
    const url = versions[locale];
    return url === undefined ? [] : [{ url, alternates: { languages } }];
  });
}

/**
 * The visible routes of the six languages, or an error while the web has never read the routes of one of them (NFR3):
 * the sitemap then answers 500, which a crawler reads again later, rather than a sitemap with no page of that language.
 */
async function routeListsOf(): Promise<Record<Locale, RouteListResponse>> {
  const lists = await Promise.all(locales.map((locale) => getRouteList(locale)));
  return Object.fromEntries(
    locales.map((locale, index) => {
      const list = lists[index];
      if (!list) throw new Error(`Sitemap: the web has never read the routes of ${locale}`);
      return [locale, list];
    }),
  ) as Record<Locale, RouteListResponse>;
}

/**
 * The visible day trips of the six languages, or an error while the web has never read the tours of one of them
 * (NFR3 of Epic PCAR-104), as for the routes.
 */
async function tourListsOf(): Promise<Record<Locale, TourListResponse>> {
  const lists = await Promise.all(locales.map((locale) => getTourList(locale)));
  return Object.fromEntries(
    locales.map((locale, index) => {
      const list = lists[index];
      if (!list) throw new Error(`Sitemap: the web has never read the day trips of ${locale}`);
      return [locale, list];
    }),
  ) as Record<Locale, TourListResponse>;
}

/**
 * The list of day trips in each language with a visible tour, each with an `xhtml:link` to its versions in the sitemap
 * only, and `x-default` to `/en` when `/en` has one; none of a language with no visible tour (AC2, AC9 of Epic
 * PCAR-104). The tour pages come with them in a later Story.
 */
function tourEntriesOf(lists: Record<Locale, TourListResponse>): SitemapEntry[] {
  const listVersions: VersionsByLocale = {};
  for (const locale of locales) {
    if (lists[locale].tours.length > 0) listVersions[locale] = localizedUrl(locale, DAY_TRIPS_HREF);
  }
  return entriesOf(listVersions);
}

/**
 * The route list in each language with a visible route, and the page of each route in each language in which it shows
 * (AC14, AC29). Each route is known by its id, the same in every language, so the versions of its page are the URLs of
 * that id in the lists of the languages: only versions that are in the sitemap, each by the current slug of its language.
 * A hidden route, a draft translation or an old slug is in no list of the api, so in no URL here.
 */
function routeEntriesOf(lists: Record<Locale, RouteListResponse>): SitemapEntry[] {
  const listVersions: VersionsByLocale = {};
  const pageVersions = new Map<string, VersionsByLocale>();
  for (const locale of locales) {
    const { routes } = lists[locale];
    if (routes.length === 0) continue;
    listVersions[locale] = localizedUrl(locale, ROUTES_HREF);
    for (const route of routes) {
      const versions = pageVersions.get(route.id) ?? {};
      versions[locale] = localizedUrl(locale, routeHref(route.slug));
      pageVersions.set(route.id, versions);
    }
  }

  // The pages in the order of the languages, then of the admin within a language.
  const pageEntries = locales.flatMap((locale) =>
    lists[locale].routes.map((route) => ({
      url: localizedUrl(locale, routeHref(route.slug)),
      alternates: { languages: hreflangAlternates(pageVersions.get(route.id) ?? {}) },
    })),
  );
  return [...entriesOf(listVersions), ...pageEntries];
}

/**
 * `/sitemap.xml` of the web (SEO section of the SPEC of PCAR-8, "sitemap.xml"; AC33; SEO section of the SPEC of
 * PCAR-52, "hreflang và sitemap theo bản dịch có thật"; AC29): only the pages that answer 200 and are indexed, never a
 * 404 page or a blocked one.
 *  - The home page in each of the six languages, with an `xhtml:link` to the six versions and to `x-default`.
 *  - The route list in each language with a visible route, none of a language with no visible route (AC14), and the
 *    page of each route in each language with a published translation, each with an `xhtml:link` to its versions in the
 *    sitemap only, and `x-default` to its `/en` version when it has one.
 *  - The list of day trips in each language with a visible tour, in the same way (AC2, AC9 of Epic PCAR-104).
 *  - No `lastmod` until a page has a real date of its last content change; no `changefreq` or `priority`, which Google
 *    does not use.
 *  - The URLs are absolute, from the SITE_URL of the running server read at request time after `connection()`, so each
 *    environment lists its own (NFR15, ADR-0002). The list does not depend on the indexing flag: while it is off,
 *    robots.txt blocks every crawler and every page has `noindex` (AC34). The routes come from the cache of the web
 *    under the tag `routes`, so a route that shows or hides is here within the 30 seconds of the webhook (AC14).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const homeEntries = INDEXED_HREFS.flatMap((href) => {
    const languages = absoluteLanguageAlternates(href);
    return locales.map((locale) => ({
      url: localizedUrl(locale, href),
      alternates: { languages },
    }));
  });
  const [routeLists, tourLists] = await Promise.all([routeListsOf(), tourListsOf()]);
  return [...homeEntries, ...routeEntriesOf(routeLists), ...tourEntriesOf(tourLists)];
}
