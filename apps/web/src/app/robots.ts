import { type MetadataRoute } from 'next';
import { connection } from 'next/server';

import { env } from '~/config/env/server';
import { absoluteUrl } from '~/lib/seo/site-url';

/** Every crawler: robots.txt has one group, with no group of its own for any bot, AI bots included (Q33 of the SPEC). */
const EVERY_CRAWLER = '*';
/** The path that covers the whole site. */
const WHOLE_SITE = '/';

/**
 * `/robots.txt` of the web (SEO section of the SPEC of PCAR-8, "Chung cho mọi trang của web"):
 *  - indexing flag on: one `User-agent: *` group that may crawl every path, and the `Sitemap:` line with the absolute
 *    URL of the sitemap (AC33);
 *  - indexing flag off, the default of every host until the launch: one group that blocks every crawler (AC34). The
 *    pages carry `noindex` too, from the metadata of the `[locale]` layout.
 *
 * The flag and the site URL are the SITE_INDEXING and SITE_URL of the running server, read at request time after
 * `connection()`, so one build serves every environment (NFR15, ADR-0002).
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  if (!env.SITE_INDEXING) {
    return { rules: { userAgent: EVERY_CRAWLER, disallow: WHOLE_SITE } };
  }
  return {
    rules: { userAgent: EVERY_CRAWLER, allow: WHOLE_SITE },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
