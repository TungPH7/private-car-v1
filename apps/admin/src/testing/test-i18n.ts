import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

import enBrand from '@/lib/i18n/locales/en/brand.json';
import enCommon from '@/lib/i18n/locales/en/common.json';
import enContactSettings from '@/lib/i18n/locales/en/contact-settings.json';
import enExchangeRate from '@/lib/i18n/locales/en/exchange-rate.json';
import enFaq from '@/lib/i18n/locales/en/faq.json';
import enFleet from '@/lib/i18n/locales/en/fleet.json';
import enHourlyPackages from '@/lib/i18n/locales/en/hourly-packages.json';
import enInfoPages from '@/lib/i18n/locales/en/info-pages.json';
import enPlaces from '@/lib/i18n/locales/en/places.json';
import enRoutes from '@/lib/i18n/locales/en/routes.json';
import enTours from '@/lib/i18n/locales/en/tours.json';
import viBrand from '@/lib/i18n/locales/vi/brand.json';
import viCommon from '@/lib/i18n/locales/vi/common.json';
import viContactSettings from '@/lib/i18n/locales/vi/contact-settings.json';
import viExchangeRate from '@/lib/i18n/locales/vi/exchange-rate.json';
import viFaq from '@/lib/i18n/locales/vi/faq.json';
import viFleet from '@/lib/i18n/locales/vi/fleet.json';
import viHourlyPackages from '@/lib/i18n/locales/vi/hourly-packages.json';
import viInfoPages from '@/lib/i18n/locales/vi/info-pages.json';
import viPlaces from '@/lib/i18n/locales/vi/places.json';
import viRoutes from '@/lib/i18n/locales/vi/routes.json';
import viTours from '@/lib/i18n/locales/vi/tours.json';

// A synchronous test i18n instance: real resources inline (no lazy backend, no
// language detector), Suspense OFF so components render without an async gate.
// Created once; setup.ts resets the language to 'en' after each test.
export const testI18n: i18n = i18next.createInstance();

void testI18n.use(initReactI18next).init({
  resources: {
    en: {
      brand: enBrand,
      common: enCommon,
      'contact-settings': enContactSettings,
      'exchange-rate': enExchangeRate,
      faq: enFaq,
      fleet: enFleet,
      'hourly-packages': enHourlyPackages,
      'info-pages': enInfoPages,
      places: enPlaces,
      routes: enRoutes,
      tours: enTours,
    },
    vi: {
      brand: viBrand,
      common: viCommon,
      'contact-settings': viContactSettings,
      'exchange-rate': viExchangeRate,
      faq: viFaq,
      fleet: viFleet,
      'hourly-packages': viHourlyPackages,
      'info-pages': viInfoPages,
      places: viPlaces,
      routes: viRoutes,
      tours: viTours,
    },
  },
  lng: 'en',
  fallbackLng: 'en',
  ns: [
    'brand',
    'common',
    'contact-settings',
    'exchange-rate',
    'faq',
    'fleet',
    'hourly-packages',
    'info-pages',
    'places',
    'routes',
    'tours',
  ],
  defaultNS: 'common',
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});
