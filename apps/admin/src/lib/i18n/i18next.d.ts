import 'i18next';

import type brand from './locales/en/brand.json';
import type common from './locales/en/common.json';
import type contactSettings from './locales/en/contact-settings.json';
import type exchangeRate from './locales/en/exchange-rate.json';
import type faq from './locales/en/faq.json';
import type fleet from './locales/en/fleet.json';
import type hourlyPackages from './locales/en/hourly-packages.json';
import type infoPages from './locales/en/info-pages.json';
import type places from './locales/en/places.json';
import type routes from './locales/en/routes.json';
import type tours from './locales/en/tours.json';

// Type-safe translation keys: `t('nav.login')` is checked against the English
// resources (the source of truth for keys), so a typo becomes a compile error.
// The top-level import makes this a module so the `declare module` augmentation
// merges correctly.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: {
      brand: typeof brand;
      common: typeof common;
      'contact-settings': typeof contactSettings;
      'exchange-rate': typeof exchangeRate;
      faq: typeof faq;
      fleet: typeof fleet;
      'hourly-packages': typeof hourlyPackages;
      'info-pages': typeof infoPages;
      places: typeof places;
      routes: typeof routes;
      tours: typeof tours;
    };
  }
}
