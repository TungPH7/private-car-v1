import { type Metadata } from 'next';

import { defaultLocale, isLocale, type Locale, localeSettings, locales } from '~/config/i18n';
import { getPathname } from '~/i18n/navigation';
import { absoluteUrl } from '~/lib/seo/site-url';

/**
 * Maps the hreflang of every language to the pathname (relative, with its locale prefix) of a logical href. The key is
 * the BCP 47 tag of `~/config/i18n` (`zh-Hans`, not the URL prefix `zh`), so the `<link hreflang>` of a page and the
 * `xhtml:link` of the sitemap carry it (SEO section of the SPEC of PCAR-8).
 * Dùng `getPathname` của next-intl (KHÔNG nối `/${locale}${href}` tay) → đúng theo `routing`
 * và tự đúng kể cả khi sau này khai localized pathnames (vd `/vi/san-pham`).
 */
export function localizedPathnames(href: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const locale of locales) {
    map[localeSettings[locale].languageTag] = getPathname({ locale, href });
  }
  return map;
}

/**
 * `alternates` cho `generateMetadata` của một trang:
 *  - `canonical` = URL của CHÍNH locale hiện tại (chống nội dung trùng giữa các locale);
 *  - `languages` = the languages in which the page answers 200 and is indexed, every language by default, and
 *    `x-default` to `/en` when `/en` is one of them (Google dùng cho người dùng không khớp ngôn ngữ nào).
 *
 * Trả PATH TƯƠNG ĐỐI — `metadataBase` (root layout) sẽ ghép thành URL tuyệt đối + emit thẻ
 * `<link rel="canonical">` / `<link rel="alternate" hreflang>`.
 */
export function localizedAlternates(
  localeInput: string,
  href: string,
  languages: readonly Locale[] = locales,
): Metadata['alternates'] {
  return {
    canonical: localizedPathname(localeInput, href),
    languages: hreflangAlternates(
      Object.fromEntries(languages.map((locale) => [locale, getPathname({ locale, href })])),
    ),
  };
}

/** The hreflang Google reads as the version for a reader whose language matches none of the others. */
const X_DEFAULT = 'x-default';

/** The path or the URL of a page in each language in which it answers 200 and is indexed. */
export type VersionsByLocale = Partial<Record<Locale, string>>;

/**
 * The hreflang of the versions of a page (SEO section of the SPEC of PCAR-52, "hreflang và sitemap theo bản dịch có
 * thật"): each version keyed by the BCP 47 tag of its language, in the order of the languages, and `x-default` to the
 * version of the default language `/en` when there is one, none otherwise. The hreflang links of a page and the
 * `xhtml:link` of its URLs in the sitemap both list this set, so a version that is missing or not indexed is in neither.
 */
export function hreflangAlternates(versions: VersionsByLocale): Record<string, string> {
  const map: Record<string, string> = {};
  for (const locale of locales) {
    const version = versions[locale];
    if (version !== undefined) map[localeSettings[locale].languageTag] = version;
  }
  const defaultVersion = versions[defaultLocale];
  if (defaultVersion !== undefined) map[X_DEFAULT] = defaultVersion;
  return map;
}

/**
 * The pathname of a logical href in each of the six languages, and `x-default` to the default language `/en`, keyed by
 * hreflang (SEO section of the SPEC of PCAR-8): the one set that the hreflang links of a page and the `xhtml:link` of
 * its URLs in the sitemap both list (AC32, AC33).
 */
export function languageAlternates(href: string): Record<string, string> {
  return {
    ...localizedPathnames(href),
    [X_DEFAULT]: getPathname({ locale: defaultLocale, href }),
  };
}

/**
 * URL TUYỆT ĐỐI (kèm tiền tố locale) cho một href logic — dùng nơi cần absolute KHÔNG qua metadataBase:
 * JSON-LD (breadcrumb `item`, ItemList `url`), og:url tay… `metadataBase` chỉ áp cho field trong
 * `Metadata`, KHÔNG áp cho chuỗi ta tự nhúng vào JSON-LD.
 */
export function localizedUrl(localeInput: string, href: string): string {
  return absoluteUrl(localizedPathname(localeInput, href));
}

/**
 * The pathname (relative, with its locale prefix) of a logical href in one language, the default language for an
 * unsupported one: the canonical of a page and its `og:url`, which `metadataBase` makes absolute.
 */
export function localizedPathname(localeInput: string, href: string): string {
  const currentLocale = isLocale(localeInput) ? localeInput : defaultLocale;
  return getPathname({ locale: currentLocale, href });
}

/** The logical href (with no locale prefix) of a page in each language in which it answers 200 and is indexed. */
export type HrefsByLocale = Partial<Record<Locale, string>>;

/**
 * `alternates` of a page whose path differs by language, such as a route page with a slug of its own in each language
 * (SEO section of the SPEC of PCAR-52, USR-ROUT02 "Technical"; AC26):
 *  - `canonical`: the pathname of the page in the language of the URL;
 *  - `languages`: each version that exists, by its own href, and `x-default` to the `/en` version when there is one,
 *    as `hreflangAlternates` writes them.
 * Relative paths, which `metadataBase` makes absolute.
 */
export function versionAlternates(
  localeInput: string,
  href: string,
  hrefs: HrefsByLocale,
): Metadata['alternates'] {
  const versions: VersionsByLocale = {};
  for (const locale of locales) {
    const version = hrefs[locale];
    if (version !== undefined) versions[locale] = getPathname({ locale, href: version });
  }
  return {
    canonical: localizedPathname(localeInput, href),
    languages: hreflangAlternates(versions),
  };
}
