import { type Metadata } from 'next';

import { defaultLocale, isLocale, type Locale, localeSettings, locales } from '~/config/i18n';
import {
  type HrefsByLocale,
  localizedAlternates,
  localizedPathname,
  versionAlternates,
} from '~/lib/seo/alternates';
import { formatPageTitle } from '~/lib/seo/page-title';

// The head tags of the web (SEO section of the SPEC of PCAR-8, "Chung cho mọi trang của web"; AC32). Next merges the
// metadata of a layout and of its page shallowly: a page that sets `openGraph` replaces the whole `openGraph` of the
// layout, so the Open Graph of a page carries the fields of the site again.

/** `og:type` of every page of the web. */
const OG_TYPE = 'website';
/** The Twitter card of every page (AC32). */
const TWITTER_CARD = 'summary_large_image';
/** The images of Open Graph, such as those Next resolves from the `opengraph-image` file of a parent segment. */
export type OpenGraphImages = NonNullable<Metadata['openGraph']>['images'];

/** One image of Open Graph: a URL alone, or its descriptor. */
type OpenGraphImage = Exclude<NonNullable<OpenGraphImages>, readonly unknown[] | unknown[]>;

/** The images with the alt of the page: `og:image:alt` (AC32). The alt carries the brand of the configuration, so it is
 * set here, where the page knows it, rather than as the static `alt` of the `opengraph-image` file. */
function withAlt(images: NonNullable<OpenGraphImages>, alt: string): OpenGraphImage[] {
  const list: OpenGraphImage[] = Array.isArray(images) ? images : [images];
  return list.map((image) =>
    typeof image === 'string' || image instanceof URL ? { url: image, alt } : { ...image, alt },
  );
}

/** The robots tag of every page while the indexing flag of the environment is off (AC34). */
const NOT_INDEXED: NonNullable<Metadata['robots']> = { index: false, follow: false };

/** The name of the meta tag Naver Search Advisor verifies the site with. */
const NAVER_VERIFICATION_TAG = 'naver-site-verification';

/**
 * `og:locale` of the page and `og:locale:alternate` of the other languages its hreflang lists, in the order of the
 * languages: the five others by default, and only those with a version for a page that answers 200 in fewer languages,
 * such as a route page or the route list (SEO section of the SPEC of PCAR-52, "hreflang và sitemap theo bản dịch có
 * thật").
 */
function openGraphLocales(
  localeInput: string,
  versions: readonly Locale[] = locales,
): { locale: string; alternateLocale: string[] } {
  const current = isLocale(localeInput) ? localeInput : defaultLocale;
  return {
    locale: localeSettings[current].ogLocale,
    alternateLocale: locales
      .filter((other) => other !== current && versions.includes(other))
      .map((other) => localeSettings[other].ogLocale),
  };
}

/** The languages of the versions of a page whose path differs by language: the ones its hreflang lists. */
function versionLocales(hrefs: HrefsByLocale): Locale[] {
  return locales.filter((locale) => hrefs[locale] !== undefined);
}

type BuildSiteMetadataInput = {
  /** Locale hiện tại (chuỗi từ `params`); helper tự validate. */
  locale: string;
  /** The brand name of the configuration (AC30). */
  brandName: string;
  /** The public URL of the environment, read at request time (NFR15). */
  siteUrl: string;
  /** The code of the naver-site-verification tag, set on Production only (Q32 of the SPEC). */
  naverSiteVerification?: string | undefined;
  /** The indexing flag of the environment, SITE_INDEXING: off on every host until the launch (AC34). */
  indexing: boolean;
};

/**
 * The metadata of the `[locale]` layout, the default of every page under it:
 *  - `metadataBase`: the public URL of the environment, so the relative canonical, hreflang and `og:url` become
 *    absolute URLs of the host that serves the page;
 *  - the title template `%s · <brand>`, and the brand alone for a page with no title (AC30);
 *  - the Open Graph of the site in the language of the page, and the large image Twitter card (AC32);
 *  - no meta description: every indexed page has its own, and the error pages are not indexed;
 *  - the naver-site-verification tag, only when the environment has its code;
 *  - `noindex, nofollow` on every page while the indexing flag of the environment is off (AC34). No page under the
 *    layout sets `robots` of its own then, so the tag of the layout reaches every one of them.
 */
export function buildSiteMetadata({
  locale,
  brandName,
  siteUrl,
  naverSiteVerification,
  indexing,
}: BuildSiteMetadataInput): Metadata {
  return {
    metadataBase: new URL(siteUrl),
    title: { default: brandName, template: formatPageTitle('%s', brandName) },
    applicationName: brandName,
    openGraph: { type: OG_TYPE, siteName: brandName, ...openGraphLocales(locale) },
    twitter: { card: TWITTER_CARD },
    ...(naverSiteVerification
      ? { verification: { other: { [NAVER_VERIFICATION_TAG]: naverSiteVerification } } }
      : {}),
    ...(indexing ? {} : { robots: NOT_INDEXED }),
  };
}

type BuildPageMetadataInput = {
  /** Locale hiện tại (chuỗi từ `params`); helper tự validate. */
  locale: string;
  /** The brand name of the configuration (AC30), the `og:site_name` of the page. */
  brandName: string;
  /** Tiêu đề trang (đã dịch), without the brand: the template of the layout adds it (`%s · <brand>`). */
  title: string;
  /** Meta description (đã dịch). Bỏ qua nếu trang không cần. */
  description?: string;
  /** Href LOGIC (không tiền tố locale), vd `/products`. Dùng dựng canonical + hreflang. */
  pathname: string;
  /** `false` cho trang riêng tư/tiện ích → noindex (mặc định `true` = trang công khai). */
  index?: boolean;
  /**
   * The shared image of the parent segments, `(await parent).openGraph?.images`: Next resolves the `opengraph-image`
   * file of `[locale]` into the Open Graph of the layout, which the Open Graph of the page replaces as a whole.
   */
  images?: OpenGraphImages | undefined;
  /** The alt of the shared image, `og:image:alt`, in the language of the page and with the brand of the configuration. */
  imageAlt?: string;
  /**
   * The languages in which the page answers 200 and is indexed, the ones its hreflang lists; every language by default.
   * The route list passes the languages with a visible route (AC14).
   */
  languages?: readonly Locale[];
  /**
   * The logical href of the page in each language in which it answers 200 and is indexed, for a page whose path differs
   * by language, such as a route page, which has a slug of its own in each language with a published translation
   * (AC26). It replaces `languages`: its hreflang lists each of these versions by its own href.
   */
  hrefs?: HrefsByLocale;
  /**
   * `true` for a page that answers 200 with nothing to index yet, such as the route list of a language with no visible
   * route (AC14): `noindex, follow`, so that Google keeps no empty page but still follows its links, and no canonical,
   * hreflang or Open Graph of its own.
   */
  empty?: boolean;
  /**
   * The indexing flag of the environment, SITE_INDEXING. An empty page sets `noindex, follow` only while it is on: while
   * it is off, the page sets no robots tag, so the `noindex, nofollow` of the layout stays (AC34 of PCAR-8).
   */
  indexing?: boolean;
};

/** The robots tag of a page that answers 200 with nothing to index yet: not indexed, its links followed (AC14). */
const EMPTY_PAGE_ROBOTS: NonNullable<Metadata['robots']> = { index: false, follow: true };

/**
 * The metadata of a page (AC32):
 *  - Trang công khai (`index: true`): title + description, `alternates` (the canonical of the page itself, hreflang to
 *    the six languages and `x-default` to `/en`), and its Open Graph: `og:title` is the title without the brand,
 *    `og:description` the meta description, `og:url` the canonical, and the shared image of the parent segments.
 *  - Trang noindex (`index: false`): title + `robots:{index:false,follow:false}`, KHÔNG hreflang
 *    (trang không vào index thì khai canonical/alternate là thừa).
 *  - An empty page (`empty: true`, AC14): title + description, `noindex, follow` while the host is indexed, and no
 *    canonical, hreflang or Open Graph of its own, for the same reason.
 *
 * ⚠️ `exactOptionalPropertyTypes` (folder 02): spread có điều kiện thay vì gán `undefined`.
 */
export function buildPageMetadata({
  locale,
  brandName,
  title,
  description,
  pathname,
  index = true,
  images,
  imageAlt,
  languages,
  hrefs,
  empty = false,
  indexing = false,
}: BuildPageMetadataInput): Metadata {
  const base: Metadata = { title, ...(description ? { description } : {}) };

  if (!index) {
    return { ...base, robots: { index: false, follow: false } };
  }
  if (empty) {
    return { ...base, ...(indexing ? { robots: EMPTY_PAGE_ROBOTS } : {}) };
  }
  return {
    ...base,
    alternates: hrefs
      ? versionAlternates(locale, pathname, hrefs)
      : localizedAlternates(locale, pathname, languages),
    openGraph: {
      type: OG_TYPE,
      siteName: brandName,
      title,
      ...(description ? { description } : {}),
      url: localizedPathname(locale, pathname),
      ...openGraphLocales(locale, hrefs ? versionLocales(hrefs) : languages),
      ...(images ? { images: imageAlt ? withAlt(images, imageAlt) : images } : {}),
    },
  };
}
