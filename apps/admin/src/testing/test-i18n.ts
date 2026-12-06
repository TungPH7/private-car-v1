import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

import enCommon from '@/lib/i18n/locales/en/common.json';
import viCommon from '@/lib/i18n/locales/vi/common.json';

// A synchronous test i18n instance: real resources inline (no lazy backend, no
// language detector), Suspense OFF so components render without an async gate.
// Created once; setup.ts resets the language to 'en' after each test.
export const testI18n: i18n = i18next.createInstance();

void testI18n.use(initReactI18next).init({
  resources: {
    en: { common: enCommon },
    vi: { common: viCommon },
  },
  lng: 'en',
  fallbackLng: 'en',
  ns: ['common'],
  defaultNS: 'common',
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});
