import { type MetadataRoute } from 'next';
import { connection } from 'next/server';

import { locales } from '~/config/i18n';
import { languageAlternates, localizedUrl } from '~/lib/seo/alternates';
import { absoluteUrl } from '~/lib/seo/site-url';

/** The logical hrefs of the pages that answer 200 and are indexed: in this Epic, the home page alone. */
const INDEXED_HREFS = ['/'];

/** The six versions of a page and `x-default` to `/en`, keyed by hreflang, as absolute URLs. */
function absoluteLanguageAlternates(href: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(languageAlternates(href)).map(([hreflang, path]) => [
      hreflang,
      absoluteUrl(path),
    ]),
  );
}

/**
 * `/sitemap.xml` of the web (SEO section of the SPEC of PCAR-8, "sitemap.xml"; AC33): only the pages that answer 200
 * and are indexed, never a 404 page or a blocked one. In this Epic that is the home page, so six URLs: the sample pages
 * of the template (/about, /products) are gone (PCAR-13).
 *  - Every page is a `<url>` in each of the six languages, and each `<url>` has an `xhtml:link` to the six versions of
 *    its page and to `x-default`, the same set as the hreflang links of the page (AC32).
 *  - No `lastmod` until a page has a real date of its last content change; no `changefreq` or `priority`, which Google
 *    does not use.
 *  - The URLs are absolute, from the SITE_URL of the running server read at request time after `connection()`, so each
 *    environment lists its own (NFR15, ADR-0002). The list does not depend on the indexing flag: while it is off,
 *    robots.txt blocks every crawler and every page has `noindex` (AC34).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  return INDEXED_HREFS.flatMap((href) => {
    const languages = absoluteLanguageAlternates(href);
    return locales.map((locale) => ({
      url: localizedUrl(locale, href),
      alternates: { languages },
    }));
  });
}
