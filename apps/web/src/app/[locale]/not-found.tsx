import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { NotFoundView } from '~/features/site/components/not-found-view';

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
export default function NotFound() {
  return <NotFoundView />;
}
