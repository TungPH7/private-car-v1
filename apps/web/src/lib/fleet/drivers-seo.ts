import { type Locale, localeSettings } from '~/config/i18n';
import { type CarsSeoLabels } from '~/lib/fleet/cars-seo';
import { DRIVERS_HREF } from '~/lib/fleet/driver-schema';
import { localizedUrl } from '~/lib/seo/alternates';
import { type WebPageLdInput } from '~/lib/seo/structured-data';

/** The texts of the JSON-LD of the page of the drivers: the same four as of the page of the cars. */
export type DriversSeoLabels = CarsSeoLabels;

/**
 * The WebPage of the JSON-LD of the page of the drivers in one language, with its breadcrumb Home → Our drivers (AC11 of
 * Epic PCAR-154). Neither a Person nor a photo of a driver: once a driver no longer shows, a search engine must hold
 * nothing of them (NFR9).
 */
export function driversWebPageLd(locale: Locale, labels: DriversSeoLabels): WebPageLdInput {
  const url = localizedUrl(locale, DRIVERS_HREF);
  return {
    url,
    name: labels.title,
    description: labels.description,
    inLanguage: localeSettings[locale].languageTag,
    breadcrumb: [
      { name: labels.home, url: localizedUrl(locale, '/') },
      { name: labels.name, url },
    ],
  };
}
