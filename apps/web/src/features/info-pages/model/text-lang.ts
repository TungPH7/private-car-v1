import { type Locale, localeSettings } from '~/config/i18n';

/**
 * The `lang` of a text of the admin on a page in another language (AC5, AC9 of Epic PCAR-152): English while the admin
 * has no text in the language of the page. None when the two are the same, as `<html lang>` says it.
 */
export function textLangOf(contentLocale: Locale, locale: Locale): string | undefined {
  return contentLocale === locale ? undefined : localeSettings[contentLocale].languageTag;
}
