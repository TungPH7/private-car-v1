import { type Locale, localeSettings } from '~/config/i18n';
import { type VehicleType } from '~/lib/routes/route-schema';
import { localizedUrl } from '~/lib/seo/alternates';
import { type OfferLdInput, type WebPageLdInput } from '~/lib/seo/structured-data';
import { HOURLY_CAR_HIRE_HREF } from '~/lib/tours/tour-href';
import { type HourlyPackage } from '~/lib/tours/tour-schema';

// What the page of the hourly car hire tells search engines (SEO section of the SPEC of Epic PCAR-104, USR-TRIP03
// "Technical"; Story PCAR-118), as tour-seo.ts does for a tour page.

/** The logical href of the home page, under the prefix of each language. */
const HOME_HREF = '/';

/** The texts of the JSON-LD of the page in its language, from the messages of the web. */
export interface HourlyHireSeoLabels {
  /** The title of the page, without the brand. */
  title: string;
  /** The meta description of the page. */
  description: string;
  /** The H1 of the page as plain text. */
  heading: string;
  /** The name of the home page in the breadcrumb, such as "Home". */
  home: string;
  /** The name of the page in the breadcrumb, such as "Hourly car hire". */
  hourlyHire: string;
  /** The name and the description of the Offer of a car in a package, such as "4 hours, up to 50 km, 4-seat car". */
  offer: (
    hourlyPackage: HourlyPackage,
    vehicleType: VehicleType,
  ) => Pick<OfferLdInput, 'name' | 'description'>;
}

/**
 * The WebPage of the JSON-LD of the page of the hourly car hire in one language: its URL, its title and its meta
 * description; the breadcrumb Home → Hourly car hire; and the Product, named by the H1, with one Offer per package and
 * car with a price, at the price in VND the page shows. The prices of an extra hour and an extra kilometre are no Offer.
 */
export function hourlyHireWebPageLd(
  locale: Locale,
  packages: readonly HourlyPackage[],
  labels: HourlyHireSeoLabels,
): WebPageLdInput {
  const url = localizedUrl(locale, HOURLY_CAR_HIRE_HREF);
  return {
    url,
    name: labels.title,
    description: labels.description,
    inLanguage: localeSettings[locale].languageTag,
    breadcrumb: [
      { name: labels.home, url: localizedUrl(locale, HOME_HREF) },
      { name: labels.hourlyHire, url },
    ],
    product: {
      name: labels.heading,
      description: labels.description,
      offers: packages.flatMap((hourlyPackage) =>
        hourlyPackage.prices.map(({ vehicleType, vnd }) => ({
          ...labels.offer(hourlyPackage, vehicleType),
          priceVnd: vnd,
        })),
      ),
    },
  };
}
