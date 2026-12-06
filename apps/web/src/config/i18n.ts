/**
 * The one list of languages of the web (ADR-0004). Routes, the sitemap, hreflang, `<html lang>`, og:locale and the
 * language switcher all read it, so a seventh language is one line in `locales`, one in `localeSettings` and one file
 * of messages. The font of a language is not here: `base.css` picks the font stack from the `:lang()` of the page.
 *
 * next-intl 4.13 does not export `hasLocale` from its main entry, so `isLocale` validates a URL segment instead.
 */

/** The URL prefixes, in the order the language switcher lists them. */
export const locales = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

export interface LocaleSettings {
  /**
   * The BCP 47 tag of `<html lang>`, of `hreflang` and of `inLanguage`. No region, so that each language targets every
   * country; Chinese carries its script (`zh-Hans`), so that Traditional Chinese can come later without renaming it.
   */
  readonly languageTag: string;
  /** The `og:locale` of Open Graph, `ll_CC`. */
  readonly ogLocale: string;
  /** The name of the language in that language, as the language switcher shows it. */
  readonly nativeName: string;
}

/** The settings of each language, from the SEO section of the SPEC of PCAR-8. */
export const localeSettings: Readonly<Record<Locale, LocaleSettings>> = {
  en: { languageTag: 'en', ogLocale: 'en_US', nativeName: 'English' },
  vi: { languageTag: 'vi', ogLocale: 'vi_VN', nativeName: 'Tiếng Việt' },
  ko: { languageTag: 'ko', ogLocale: 'ko_KR', nativeName: '한국어' },
  zh: { languageTag: 'zh-Hans', ogLocale: 'zh_CN', nativeName: '简体中文' },
  ja: { languageTag: 'ja', ogLocale: 'ja_JP', nativeName: '日本語' },
  fr: { languageTag: 'fr', ogLocale: 'fr_FR', nativeName: 'Français' },
};

/** Type guard: narrows a URL segment or a requested locale to a `Locale`. */
export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/**
 * The language of a path from its first segment, or the default language for an unsupported prefix such as `/de`,
 * which the proxy renders in English (AC15). For a page that renders outside the provider of next-intl, such as
 * `app/global-error.tsx`.
 */
export function localeOfPathname(pathname: string): Locale {
  const firstSegment = pathname.split('/')[1] ?? '';
  return isLocale(firstSegment) ? firstSegment : defaultLocale;
}
