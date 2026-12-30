import { type MetadataRoute } from 'next';
import { connection } from 'next/server';

import { defaultLocale, type Locale, locales } from '~/config/i18n';
import { DRIVERS_HREF } from '~/lib/fleet/driver-schema';
import { getDrivers } from '~/lib/fleet/get-drivers';
import { CARS_HREF } from '~/lib/fleet/vehicle-type-schema';
import { getFaq } from '~/lib/info-pages/get-faq';
import { getInfoPage } from '~/lib/info-pages/get-info-page';
import {
  CONTACT_HREF,
  infoPageCodes,
  infoPageHref,
  type InfoPageName,
} from '~/lib/info-pages/info-page-schema';
import { getRouteList } from '~/lib/routes/get-route-list';
import { type RouteListResponse } from '~/lib/routes/route-schema';
import {
  hreflangAlternates,
  languageAlternates,
  localizedUrl,
  type VersionsByLocale,
} from '~/lib/seo/alternates';
import { absoluteUrl } from '~/lib/seo/site-url';
import { getHourlyPackages } from '~/lib/tours/get-hourly-packages';
import { getTourList } from '~/lib/tours/get-tour-list';
import { DAY_TRIPS_HREF, HOURLY_CAR_HIRE_HREF } from '~/lib/tours/tour-href';
import { type TourListResponse } from '~/lib/tours/tour-schema';

/** The logical href of the home page. */
const HOME_HREF = '/';

/** The logical href of the route list (USR-ROUT01). */
const ROUTES_HREF = '/routes';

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

/** One `<url>` for each of the six versions of a page that answers 200 and is indexed in every language. */
function everyLanguageEntriesOf(href: string): SitemapEntry[] {
  const languages = absoluteLanguageAlternates(href);
  return locales.map((locale) => ({ url: localizedUrl(locale, href), alternates: { languages } }));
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
 * Whether the admin has an hourly package, so that the hourly car hire is indexed (AC11 of Epic PCAR-104), or an error
 * while the web has never read the packages (NFR3), as for the routes.
 */
async function hasHourlyPackages(): Promise<boolean> {
  const response = await getHourlyPackages();
  if (!response) throw new Error('Sitemap: the web has never read the hourly packages');
  return response.packages.length > 0;
}

/**
 * Whether a driver shows, so that the page of the drivers is indexed (AC8 of Epic PCAR-154), or an error while the web
 * has never read the drivers (NFR5), as for the routes. The same drivers show in every language, so one read is enough.
 */
async function hasDrivers(): Promise<boolean> {
  const response = await getDrivers(defaultLocale);
  if (!response) throw new Error('Sitemap: the web has never read the drivers');
  return response.drivers.length > 0;
}

/**
 * The information pages in each language the admin has a text in, and the FAQ in each language with a question that shows
 * (AC5, AC9, AC28 of Epic PCAR-152), one `<url>` per version, or an error while the web has never read one of them
 * (NFR4), as for the routes. The answer of the api lists the languages of the page whatever the language asked for, so
 * one read per page is enough.
 */
async function infoPageEntries(): Promise<SitemapEntry[]> {
  const versionsOf = (page: InfoPageName, languages: readonly Locale[]) => {
    const href = infoPageHref(page);
    return entriesOf(
      Object.fromEntries(languages.map((locale) => [locale, localizedUrl(locale, href)])),
    );
  };
  const [faq, ...pages] = await Promise.all([
    getFaq(defaultLocale),
    ...infoPageCodes.map(async (page) => {
      const content = await getInfoPage(page, defaultLocale);
      if (!content) throw new Error(`Sitemap: the web has never read the page ${page}`);
      return versionsOf(page, content.locales);
    }),
  ]);
  if (!faq) throw new Error('Sitemap: the web has never read the FAQ');
  return [...pages.flat(), ...versionsOf('faq', faq.locales)];
}

/** What the sitemap reads of a route or of a day trip in one language: its id, and its current slug there. */
interface ListedPage {
  readonly id: string;
  readonly slug: string;
}

/**
 * A list, such as the route list, in each language with a visible item, and the page of each item in each language in
 * which it shows, at `{listHref}/{slug}` (AC14 and AC29 of Epic PCAR-52; AC2 and AC9 of Epic PCAR-104). Each item is
 * known by its id, the same in every language, so the versions of its page are the URLs of that id in the lists of the
 * languages: only versions that are in the sitemap, each by the current slug of its language. A hidden item, a draft
 * translation or an old slug is in no list of the api, so in no URL here.
 */
function listAndPageEntriesOf(
  listHref: string,
  itemsOf: (locale: Locale) => readonly ListedPage[],
): SitemapEntry[] {
  const urlOf = (locale: Locale, slug: string) => localizedUrl(locale, `${listHref}/${slug}`);
  const listVersions: VersionsByLocale = {};
  const pageVersions = new Map<string, VersionsByLocale>();
  for (const locale of locales) {
    const items = itemsOf(locale);
    if (items.length === 0) continue;
    listVersions[locale] = localizedUrl(locale, listHref);
    for (const { id, slug } of items) {
      const versions = pageVersions.get(id) ?? {};
      versions[locale] = urlOf(locale, slug);
      pageVersions.set(id, versions);
    }
  }

  // The pages in the order of the languages, then of the admin within a language.
  const pageEntries = locales.flatMap((locale) =>
    itemsOf(locale).map(({ id, slug }) => ({
      url: urlOf(locale, slug),
      alternates: { languages: hreflangAlternates(pageVersions.get(id) ?? {}) },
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
 *  - The list of day trips in each language with a visible tour, and the page of each tour in each language with a
 *    published translation, in the same way (AC2, AC9 of Epic PCAR-104).
 *  - The hourly car hire in each of the six languages, like the home page, while the admin has a package (AC9, AC11).
 *  - Each information page in each language with a text, and the FAQ in each language with a question that shows, with an
 *    `xhtml:link` to those versions only (AC5, AC9, AC28 of PCAR-152).
 *  - The Contact page in each of the six languages, whose words are the web's own (AC28 of PCAR-152).
 *  - The page of the cars in each of the six languages, whose title and words are the web's own (AC11 of PCAR-154).
 *  - The page of the drivers in each of the six languages, while a driver shows (AC8, AC11 of PCAR-154).
 *  - No `lastmod` until a page has a real date of its last content change; no `changefreq` or `priority`, which Google
 *    does not use.
 *  - The URLs are absolute, from the SITE_URL of the running server read at request time after `connection()`, so each
 *    environment lists its own (NFR15, ADR-0002). The list does not depend on the indexing flag: while it is off,
 *    robots.txt blocks every crawler and every page has `noindex` (AC34). The routes come from the cache of the web
 *    under the tag `routes`, so a route that shows or hides is here within the 30 seconds of the webhook (AC14).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [routeLists, tourLists, hourlyCarHire, infoPages, drivers] = await Promise.all([
    routeListsOf(),
    tourListsOf(),
    hasHourlyPackages(),
    infoPageEntries(),
    hasDrivers(),
  ]);
  return [
    ...everyLanguageEntriesOf(HOME_HREF),
    ...listAndPageEntriesOf(ROUTES_HREF, (locale) => routeLists[locale].routes),
    ...listAndPageEntriesOf(DAY_TRIPS_HREF, (locale) => tourLists[locale].tours),
    ...(hourlyCarHire ? everyLanguageEntriesOf(HOURLY_CAR_HIRE_HREF) : []),
    ...infoPages,
    ...everyLanguageEntriesOf(CONTACT_HREF),
    ...everyLanguageEntriesOf(CARS_HREF),
    ...(drivers ? everyLanguageEntriesOf(DRIVERS_HREF) : []),
  ];
}
