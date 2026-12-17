import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { JsonLd } from '~/components/seo/json-ld';
import { defaultLocale, isLocale, localeSettings } from '~/config/i18n';
import { MessageBar } from '~/features/message-bar/components/message-bar';
import { HomeHero } from '~/features/site/components/home-hero';
import { localizedUrl } from '~/lib/seo/alternates';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/** The logical href of the home page, under the prefix of each language. */
const HOME_HREF = '/';

/**
 * The metadata of the home page (USR-HOME01, AC32): the title and the meta description of the SEO section of the SPEC
 * of PCAR-8, in the language of the page, the title joined to the brand by the template of the layout ("%s · Lantern
 * Drivers"); the canonical and hreflang of `/{locale}` with `x-default` to `/en`; and the Open Graph of the page, which
 * keeps the shared image that Next resolved for the layout from `[locale]/opengraph-image`, with its alt in the language
 * of the page and the brand of the configuration ("Lantern Drivers: private car with driver across Central Vietnam").
 */
export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { locale } = await params;
  const [t, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getTranslations({ locale, namespace: 'Home' }),
    getTranslations({ locale, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  return buildPageMetadata({
    locale,
    brandName,
    title: t('metaTitle'),
    description: t('metaDescription'),
    pathname: HOME_HREF,
    images: openGraph?.images,
    imageAlt: tSeo('ogImageAlt', { brand: brandName }),
  });
}

/**
 * The home page `/{locale}` (USR-HOME01), in the route group `(marketing)`, which adds nothing to the URL. The header
 * and the footer come from the layout; the page holds the hero, the only section of the home page in this Epic: the
 * sections of Epic F02 come under it. The page composes the two features of the hero: the hero of `site`, and the
 * message bar of PCAR-52 in it, which renders nothing when WhatsApp has no valid number (AC10).
 */
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'Home' });
  // The brand and the phone of the configuration (AC30, AC31), from the same cached entry as the layout.
  const settings = await getSiteSettings();
  const current = isLocale(locale) ? locale : defaultLocale;

  return (
    <>
      {/* USR-HOME01 "Technical": the one JSON-LD of the page, a @graph of the Organization, the WebSite and the
          WebPage of /{locale}, whose name and description are the title and the meta description of the page. */}
      <JsonLd
        data={siteGraphLd({
          brandName: settings.brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage: {
            url: localizedUrl(current, HOME_HREF),
            name: t('metaTitle'),
            description: t('metaDescription'),
            inLanguage: localeSettings[current].languageTag,
          },
        })}
      />
      <main>
        <HomeHero messageBar={<MessageBar locale={current} />} />
      </main>
    </>
  );
}
