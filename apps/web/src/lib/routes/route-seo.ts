import { type Locale, localeSettings } from '~/config/i18n';
import { mediaUrl } from '~/lib/media/media-url';
import { type RouteDetail, type RouteSummary, type VehicleType } from '~/lib/routes/route-schema';
import { type HrefsByLocale, localizedUrl } from '~/lib/seo/alternates';
import { type OfferLdInput, type WebPageLdInput } from '~/lib/seo/structured-data';

// What a route page tells search engines (SEO section of the SPEC of PCAR-52, USR-ROUT02 "Technical"; Story PCAR-73):
// the href of each of its versions, and the WebPage of its JSON-LD. Every value is the text the page shows: the title,
// the meta description and the name of the translation of the admin, and the prices of the api.

/** The logical hrefs of the home page and of the route list, under the prefix of each language. */
const HOME_HREF = '/';
const ROUTES_HREF = '/routes';

/** The logical href of the page of a route in one language, by its slug there (USR-ROUT02). */
export function routeHref(slug: string): string {
  return `${ROUTES_HREF}/${slug}`;
}

/**
 * The logical href of each version of the page of a route: one for each published translation, by its current slug in
 * that language, and none in a language with no published translation, where the page answers 404 (AC26, AC27).
 */
export function routeHrefs(route: RouteSummary): HrefsByLocale {
  const hrefs: HrefsByLocale = {};
  for (const { locale, slug } of route.alternates) hrefs[locale] = routeHref(slug);
  return hrefs;
}

/** The texts of the JSON-LD of a route page in its language, from the messages of the web. */
export interface RouteSeoLabels {
  /** The name of the home page in the breadcrumb, such as "Home". */
  home: string;
  /** The name of the route list in the breadcrumb, such as "Routes". */
  routes: string;
  /** The name and the description of the Offer of a car, such as "4-seat car". */
  offer: (vehicleType: VehicleType) => Pick<OfferLdInput, 'name' | 'description'>;
}

/**
 * The WebPage of the JSON-LD of the page of a route in one language (USR-ROUT02 "Technical"):
 *  - its URL, the title of the translation without the brand, its meta description and the language of the page;
 *  - the breadcrumb Home → Routes → the name of the route;
 *  - the cover at its absolute URL on the host of the web, with the size of the api, when the route has one;
 *  - the Product: the name of the route, which is the H1, the meta description, and one Offer per car with a price, at
 *    the price in VND the page shows.
 */
export function routeWebPageLd(
  locale: Locale,
  route: RouteDetail,
  labels: RouteSeoLabels,
): WebPageLdInput {
  const url = localizedUrl(locale, routeHref(route.slug));
  const cover = route.coverImage;
  return {
    url,
    name: route.seoTitle,
    description: route.seoDescription,
    inLanguage: localeSettings[locale].languageTag,
    breadcrumb: [
      { name: labels.home, url: localizedUrl(locale, HOME_HREF) },
      { name: labels.routes, url: localizedUrl(locale, ROUTES_HREF) },
      { name: route.name, url },
    ],
    ...(cover
      ? { primaryImage: { url: mediaUrl(cover.key), width: cover.width, height: cover.height } }
      : {}),
    product: {
      name: route.name,
      description: route.seoDescription,
      offers: route.prices.map(({ vehicleType, vnd }) => ({
        ...labels.offer(vehicleType),
        priceVnd: vnd,
      })),
    },
  };
}
