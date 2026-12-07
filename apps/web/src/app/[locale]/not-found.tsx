import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { JsonLd } from '~/components/seo/json-ld';
import { NotFoundView } from '~/features/site/components/not-found-view';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

/**
 * The title of the 404 page, "Page not found · <brand>" through the template of the layout (SEO section of the SPEC of
 * PCAR-8, USR-ERR01). No description, canonical or hreflang: the page is never indexed, and Next adds
 * `<meta name="robots" content="noindex">` to every 404 response itself.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('NotFound');
  return { title: t('title') };
}

/**
 * The 404 page, USR-ERR01, inside the `[locale]` layout and so between its header and footer (AC5). `notFound()` of
 * `[...rest]` or of the layout runs before the first byte, as no `<Suspense>` wraps it (ADR-0002), so the response is
 * a real HTTP 404 in the language of the URL, and in English for an unsupported prefix such as /de (AC15).
 */
export default async function NotFound() {
  const settings = await getSiteSettings();

  return (
    <>
      {/* The one JSON-LD of the page: the Organization and the WebSite of the site, and no WebPage, as the page is not
          indexed (USR-ERR01 "Technical"). */}
      <JsonLd
        data={siteGraphLd({
          brandName: settings.brandName,
          telephone: telephoneOf(settings.contactChannels),
        })}
      />
      <NotFoundView />
    </>
  );
}
