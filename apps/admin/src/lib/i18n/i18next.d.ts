import 'i18next';

import type common from './locales/en/common.json';
import type exchangeRate from './locales/en/exchange-rate.json';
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
      common: typeof common;
      'exchange-rate': typeof exchangeRate;
      places: typeof places;
      routes: typeof routes;
      tours: typeof tours;
    };
  }
}
