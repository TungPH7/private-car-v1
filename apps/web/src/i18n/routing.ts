import { defineRouting } from 'next-intl/routing';

import { defaultLocale, locales } from '~/config/i18n';

/**
 * The routing of next-intl, from the one list of languages of `~/config/i18n` (ADR-0004). The proxy, the navigation
 * wrappers and `getRequestConfig` share it.
 *
 * - `localePrefix` stays 'always': every page has its prefix, `/en` included.
 * - `localeDetection: false`: `/` always goes to `/en`, never by `Accept-Language` (story "Sáu ngôn ngữ trên web").
 * - `localeCookie: false`: the web sets no cookie of its own (NFR20).
 * - `alternateLinks: false`: no `Link` header of alternates; hreflang lives in the `<head>` of each page, with the
 *   BCP 47 tag of each language (`zh-Hans`), which the header of next-intl would write as `zh`.
 */
export const routing = defineRouting({
  locales,
  defaultLocale,
  localeDetection: false,
  localeCookie: false,
  alternateLinks: false,
});
