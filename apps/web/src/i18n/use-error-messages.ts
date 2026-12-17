import { useEffect, useState } from 'react';

import { type Locale } from '~/config/i18n';

import type enMessages from '../../messages/en.json';

/** The strings of the page of a render error, the `Error` namespace of the messages. */
export type ErrorMessages = (typeof enMessages)['Error'];

/** A file of messages as this hook reads it: its `Error` namespace, which every language has. */
type MessagesModule = { default: { Error: ErrorMessages } };

// One chunk per language, loaded only when a page fails: the bundle of every page keeps none of them.
const loaders: Readonly<Record<Locale, () => Promise<MessagesModule>>> = {
  en: () => import('../../messages/en.json'),
  vi: () => import('../../messages/vi.json'),
  ko: () => import('../../messages/ko.json'),
  zh: () => import('../../messages/zh.json'),
  ja: () => import('../../messages/ja.json'),
  fr: () => import('../../messages/fr.json'),
};

/**
 * The strings of the page of a render error in a language, for `app/global-error.tsx`: it renders when the layout
 * itself fails, outside the provider of next-intl, so it loads them itself. `null` until they have loaded.
 */
export function useErrorMessages(locale: Locale): ErrorMessages | null {
  const [loaded, setLoaded] = useState<{ locale: Locale; messages: ErrorMessages } | null>(null);

  useEffect(() => {
    let current = true;
    void loaders[locale]().then(({ default: messages }) => {
      if (current) setLoaded({ locale, messages: messages.Error });
    });
    return () => {
      current = false;
    };
  }, [locale]);

  return loaded?.locale === locale ? loaded.messages : null;
}
