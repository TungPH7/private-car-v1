import type { Metadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { HomeHero } from '~/features/site/components/home-hero';
import { buildPageMetadata } from '~/lib/seo/metadata';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/**
 * The metadata of the home page (USR-HOME01): the title and the meta description of the SEO section of the SPEC of
 * PCAR-8, in the language of the page, the title joined to the brand by the template of the layout ("%s · Lantern
 * Drivers"), and the canonical and hreflang of `/{locale}` with `x-default` to `/en`, from `buildPageMetadata`.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Home' });
  return buildPageMetadata({
    locale,
    title: t('metaTitle'),
    description: t('metaDescription'),
    pathname: '/',
  });
}

/**
 * The home page `/{locale}` (USR-HOME01), in the route group `(marketing)`, which adds nothing to the URL. The header
 * and the footer come from the layout; the page holds the hero, the only section of the home page in this Epic: the
 * sections of Epic F02 come under it.
 */
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main>
      <HomeHero />
    </main>
  );
}
