import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { defaultLocale, isLocale, type Locale } from '~/config/i18n';
import { FaqPage } from '~/features/info-pages/components/faq-page';
import { openingMessage } from '~/lib/chat/opening-message';
import { type FaqResponse } from '~/lib/info-pages/faq-schema';
import { getFaq } from '~/lib/info-pages/get-faq';
import { infoPageHref } from '~/lib/info-pages/info-page-schema';
import { infoPageWebPageLd } from '~/lib/info-pages/info-page-seo';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { buildContactLinks, telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import styles from '../info-page-route.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/** Whether a question shows in the language of the page itself, so that the page is indexed (AC9). */
function hasOwnQuestions(faq: FaqResponse | null, locale: Locale): boolean {
  return faq !== null && faq.contentLocale === locale && faq.items.length > 0;
}

/**
 * The metadata of the FAQ (USR-INFO04 of the SEO section of the SPEC of Epic PCAR-152; AC9, AC28): its fixed title and
 * meta description; the canonical of the page itself; hreflang to the languages with a question, and `x-default` to
 * `/en`; and the shared image of the language. A language with no question of its own shows the English ones with
 * `noindex, follow` and no canonical or hreflang.
 */
export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // Request time before any read of the env or of the questions (ADR-0002).
  await connection();
  const { locale } = await params;
  const current = isLocale(locale) ? locale : defaultLocale;
  const [faq, t, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getFaq(current),
    getTranslations({ locale: current, namespace: 'InfoPages' }),
    getTranslations({ locale: current, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  return buildPageMetadata({
    locale: current,
    brandName,
    title: t('metaTitle.faq'),
    description: t('faq.metaDescription'),
    pathname: infoPageHref('faq'),
    languages: faq?.locales ?? [],
    images: openGraph?.images,
    imageAlt: tSeo('ogImageAlt', { brand: brandName }),
    indexing: env.SITE_INDEXING,
    empty: !hasOwnQuestions(faq, current),
  });
}

/**
 * The FAQ, `/{locale}/faq` (USR-INFO04 of docs/specs/PCAR-152/design.md). Its questions come from the cache of the web,
 * or from the last good answer when the api fails. When the web has never read them, the page throws, so `error.tsx`
 * answers 500 with noindex, rather than a page with no question that Google would keep (NFR4). Its JSON-LD is a WebPage
 * and its breadcrumb, only when the page is indexed, and never an FAQPage: Google dropped that rich result. The channels
 * of "Still have a question?" open with the message of the admin in the language of the page (AC14).
 */
export default async function FaqRoutePage({ params }: { params: Promise<{ locale: string }> }) {
  // Request time before any read of the questions (ADR-0002): with no api, `next build` must not prerender it.
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [faq, settings, t, tSeo] = await Promise.all([
    getFaq(locale),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'InfoPages' }),
    getTranslations({ locale, namespace: 'Seo' }),
  ]);
  if (faq === null) throw new Error(`FAQ: the web has never read the questions of ${locale}`);
  const { brandName } = settings;

  return (
    <>
      <JsonLd
        data={siteGraphLd({
          brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage: hasOwnQuestions(faq, locale)
            ? infoPageWebPageLd(locale, 'faq', {
                title: t('metaTitle.faq'),
                description: t('faq.metaDescription'),
                home: tSeo('home'),
                name: t('name.faq'),
              })
            : undefined,
        })}
      />
      {/* No photo behind the header: its bar is solid, as on the route list. */}
      <main className={`${styles.page} ${styles.column}`} data-header="solid">
        <FaqPage
          content={faq}
          brandName={brandName}
          contactLinks={buildContactLinks(settings.contactChannels, {
            message: openingMessage(settings, locale),
          })}
        />
      </main>
    </>
  );
}
