// The languages of the content of the web (API Contract of docs/specs/PCAR-52/plan.md, `Locale`), in the order the web
// lists them. Not the languages of the admin itself (src/lib/i18n/config.ts): a route or a place has a translation in
// each of these, whatever language the admin speaks.
export const CONTENT_LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;

export type ContentLocale = (typeof CONTENT_LOCALES)[number];

/** The name of each language, written in that language, as a screen reader says it (ADM-ROUT01.11). */
export const CONTENT_LOCALE_NAMES: Readonly<Record<ContentLocale, string>> = {
  en: 'English',
  vi: 'Tiếng Việt',
  ko: '한국어',
  zh: '中文',
  ja: '日本語',
  fr: 'Français',
};

export function isContentLocale(value: string): value is ContentLocale {
  return (CONTENT_LOCALES as readonly string[]).includes(value);
}
