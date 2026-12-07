import { type Graph, type Organization, type WebPage, type WebSite } from 'schema-dts';

import { localeSettings, locales } from '~/config/i18n';
import { getSiteUrl } from '~/lib/seo/site-url';

// schema-dts (the schema.org types Google publishes) checks every @type and property at typecheck. Each page has one
// `<script type="application/ld+json">` holding one `@graph`, whose entities point at one another by an absolute and
// fixed `@id` (SEO section of the SPEC of PCAR-8, "Chung cho mọi trang của web" and USR-HOME01 "Technical").

const CONTEXT = 'https://schema.org';

/** The WebPage of an indexed page: its canonical URL, its title without the brand, its meta description. */
export interface WebPageLdInput {
  /** The absolute canonical URL of the page, such as `https://…/en`. */
  url: string;
  /** The title of the page, the `%s` of its `<title>`, without the brand. */
  name: string;
  /** The meta description of the page. */
  description: string;
  /** The BCP 47 tag of the language of the page, as its `<html lang>`. */
  inLanguage: string;
}

export interface SiteGraphLdInput {
  /** The brand name of the configuration (AC30). */
  brandName: string;
  /** The phone channel in E.164 form, only when it has a well-formed value (AC31). */
  telephone?: string | undefined;
  /** The WebPage of an indexed page; none on a page that is not indexed, such as the 404 page. */
  webPage?: WebPageLdInput | undefined;
}

/**
 * The `@graph` of a page of the web: the Organization and the WebSite, the same on every page, and the WebPage of an
 * indexed page.
 *  - The Organization and the WebSite are named after the brand of the configuration (AC30), and their `url` is the
 *    root of the domain, `{origin}/`: Google reads the site name at the domain level only.
 *  - The Organization has a `telephone` only when the phone channel has a value (AC31). No `logo` yet (the wordmark is
 *    text, and `/icon.svg` of the template is not the logo of the brand), no `sameAs`, and never a rating or a review.
 */
export function siteGraphLd({ brandName, telephone, webPage }: SiteGraphLdInput): Graph {
  const origin = getSiteUrl();
  const organizationId = `${origin}/#organization`;
  const webSiteId = `${origin}/#website`;

  const organization: Organization = {
    '@type': 'Organization',
    '@id': organizationId,
    name: brandName,
    url: `${origin}/`,
    ...(telephone ? { telephone } : {}),
  };
  const webSite: WebSite = {
    '@type': 'WebSite',
    '@id': webSiteId,
    name: brandName,
    url: `${origin}/`,
    inLanguage: locales.map((locale) => localeSettings[locale].languageTag),
    publisher: { '@id': organizationId },
  };
  const page: WebPage[] = webPage
    ? [
        {
          '@type': 'WebPage',
          '@id': `${webPage.url}#webpage`,
          url: webPage.url,
          name: webPage.name,
          description: webPage.description,
          inLanguage: webPage.inLanguage,
          isPartOf: { '@id': webSiteId },
          about: { '@id': organizationId },
        },
      ]
    : [];

  return { '@context': CONTEXT, '@graph': [organization, webSite, ...page] };
}
