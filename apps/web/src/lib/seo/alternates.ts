import { type Metadata } from 'next';

import { defaultLocale, isLocale, localeSettings, locales } from '~/config/i18n';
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
 *  - `languages` = mọi locale + `x-default` (Google dùng cho người dùng không khớp ngôn ngữ nào).
 *
 * Trả PATH TƯƠNG ĐỐI — `metadataBase` (root layout) sẽ ghép thành URL tuyệt đối + emit thẻ
 * `<link rel="canonical">` / `<link rel="alternate" hreflang>`.
 */
export function localizedAlternates(localeInput: string, href: string): Metadata['alternates'] {
  return {
    canonical: localizedPathname(localeInput, href),
    languages: languageAlternates(href),
  };
}

/** The hreflang Google reads as the version for a reader whose language matches none of the others. */
const X_DEFAULT = 'x-default';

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
