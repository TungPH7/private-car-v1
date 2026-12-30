import { type Locale, localeSettings } from '~/config/i18n';
import { CARS_HREF } from '~/lib/fleet/fleet-href';
import { type VehicleTypeDetails } from '~/lib/fleet/vehicle-type-schema';
import { mediaUrl } from '~/lib/media/media-url';
import { type ImageRef } from '~/lib/routes/route-schema';
import { localizedUrl } from '~/lib/seo/alternates';
import { type WebPageLdInput } from '~/lib/seo/structured-data';

/** The texts of the JSON-LD of the page of the cars, in the language of the page. */
export interface CarsSeoLabels {
  /** The title of the page, without the brand. */
  readonly title: string;
  /** The meta description of the page. */
  readonly description: string;
  /** The name of the home page in the breadcrumb. */
  readonly home: string;
  /** The name of the page in the breadcrumb, "Our cars". */
  readonly name: string;
}

/**
 * The car whose photo the page shares (USR-FLT01 of the SEO section of the SPEC of Epic PCAR-154): the first with a
 * photo, in the order of the page; `null` while none has one, and the page then has the shared image of the language.
 */
export function firstCarWithImage(cars: readonly VehicleTypeDetails[]): VehicleTypeDetails | null {
  return cars.find((car) => car.image !== null) ?? null;
}

/**
 * The WebPage of the JSON-LD of the page of the cars in one language, with its breadcrumb Home → Our cars and the photo
 * the page shares as its main image (AC11). No ItemList, Product, Offer or Car: the SEO section leaves them out.
 */
export function carsWebPageLd(
  locale: Locale,
  labels: CarsSeoLabels,
  image: ImageRef | null,
): WebPageLdInput {
  const url = localizedUrl(locale, CARS_HREF);
  return {
    url,
    name: labels.title,
    description: labels.description,
    inLanguage: localeSettings[locale].languageTag,
    breadcrumb: [
      { name: labels.home, url: localizedUrl(locale, '/') },
      { name: labels.name, url },
    ],
    ...(image === null
      ? {}
      : { primaryImage: { url: mediaUrl(image.key), width: image.width, height: image.height } }),
  };
}
