import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/**
 * The title of the 404 page once it has rendered in the browser. The `<head>` of the 404 response takes its title from
 * `not-found.tsx`; the browser then renders the tree of this route, whose head would otherwise carry the brand alone.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'NotFound' });
  return { title: t('title') };
}

/**
 * Every path under `/{locale}` with no page of its own, and every unsupported prefix the proxy rewrites to `/en/<path>`
 * (AC15). Without this route Next answers such a path with its own 404, outside the `[locale]` layout, so the page had
 * no `lang`; here `notFound()` runs inside the layout, before the first byte, and the 404 of USR-ERR01 answers with a
 * real HTTP 404 and the `lang` of the URL (`en` for `/de`), as ADR-0002 and ADR-0004 decide.
 */
export default function CatchAllPage(): never {
  notFound();
}
