import { type Locale, localeSettings } from '~/config/i18n';
import { mediaUrl } from '~/lib/media/media-url';
import { type VehicleType } from '~/lib/routes/route-schema';
import { type HrefsByLocale, localizedUrl } from '~/lib/seo/alternates';
import { type OfferLdInput, type WebPageLdInput } from '~/lib/seo/structured-data';
import { DAY_TRIPS_HREF, tourHref } from '~/lib/tours/tour-href';
import { type TourDetail, type TourSummary } from '~/lib/tours/tour-schema';

// What a tour page tells search engines (SEO section of the SPEC of Epic PCAR-104, USR-TRIP02 "Technical"; Story
// PCAR-112), as route-seo.ts does for a route page: the href of each of its versions, and the WebPage of its JSON-LD.
// Every value is the text the page shows: the title, the meta description and the name of the translation of the admin,
// and the prices of the api.

/** The logical href of the home page, under the prefix of each language. */
const HOME_HREF = '/';

/**
 * The logical href of each version of the page of a tour: one for each published translation, by its current slug in
 * that language, and none in a language with no published translation, where the page answers 404 (AC8).
 */
export function tourHrefs(tour: TourSummary): HrefsByLocale {
  const hrefs: HrefsByLocale = {};
  for (const { locale, slug } of tour.alternates) hrefs[locale] = tourHref(slug);
  return hrefs;
}

/** The texts of the JSON-LD of a tour page in its language, from the messages of the web. */
export interface TourSeoLabels {
  /** The name of the home page in the breadcrumb, such as "Home". */
  home: string;
  /** The name of the list of day trips in the breadcrumb, such as "Day trips". */
  dayTrips: string;
  /** The name and the description of the Offer of a car, such as "4-seat car". */
  offer: (vehicleType: VehicleType) => Pick<OfferLdInput, 'name' | 'description'>;
}

/**
 * The WebPage of the JSON-LD of the page of a tour in one language (USR-TRIP02 "Technical"):
 *  - its URL, the title of the translation without the brand, its meta description and the language of the page;
 *  - the breadcrumb Home → Day trips → the name of the tour;
 *  - the cover at its absolute URL on the host of the web, with the size of the api, when the tour has one;
 *  - the Product: the name of the tour, which is the H1, the meta description, and one Offer per car with a price, at
 *    the price in VND the page shows. No TouristTrip, for which Google shows no rich result.
 */
export function tourWebPageLd(
  locale: Locale,
  tour: TourDetail,
  labels: TourSeoLabels,
): WebPageLdInput {
  const url = localizedUrl(locale, tourHref(tour.slug));
  const cover = tour.coverImage;
  return {
    url,
    name: tour.seoTitle,
    description: tour.seoDescription,
    inLanguage: localeSettings[locale].languageTag,
    breadcrumb: [
      { name: labels.home, url: localizedUrl(locale, HOME_HREF) },
      { name: labels.dayTrips, url: localizedUrl(locale, DAY_TRIPS_HREF) },
      { name: tour.name, url },
    ],
    ...(cover
      ? { primaryImage: { url: mediaUrl(cover.key), width: cover.width, height: cover.height } }
      : {}),
    product: {
      name: tour.name,
      description: tour.seoDescription,
      offers: tour.prices.map(({ vehicleType, vnd }) => ({
        ...labels.offer(vehicleType),
        priceVnd: vnd,
      })),
    },
  };
}
