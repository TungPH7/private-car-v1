import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { defaultLocale, isLocale } from '~/config/i18n';
import { ContactPage } from '~/features/contact/components/contact-page';
import { openingMessage } from '~/lib/chat/opening-message';
import { CONTACT_HREF } from '~/lib/info-pages/info-page-schema';
import { contactWebPageLd } from '~/lib/info-pages/info-page-seo';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import styles from './page.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

interface ContactRouteProps {
  params: Promise<{ locale: string }>;
}

/**
 * The metadata of the Contact page (USR-INFO02 of the SEO section of the SPEC of Epic PCAR-152; AC28): its title and meta
 * description word for word, the title joined to the brand by the template of the layout; the canonical of the page
 * itself, hreflang to the six languages and `x-default` to `/en`; and the shared image of the language.
 */
export async function generateMetadata(
  { params }: ContactRouteProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // Request time before any read of the env (ADR-0002).
  await connection();
  const { locale } = await params;
  const current = isLocale(locale) ? locale : defaultLocale;
  const [t, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getTranslations({ locale: current, namespace: 'Contact' }),
    getTranslations({ locale: current, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  return buildPageMetadata({
    locale: current,
    brandName,
    title: t('metaTitle'),
    description: t('metaDescription'),
    pathname: CONTACT_HREF,
    images: openGraph?.images,
    imageAlt: tSeo('ogImageAlt', { brand: brandName }),
    indexing: env.SITE_INDEXING,
  });
}

/**
 * The Contact page `/{locale}/contact` (USR-INFO02 of docs/specs/PCAR-152/design.md; AC10, AC11, AC14). Its words are the
 * web's own, and the channels, the QR code, the address, the hours, the email and the map are those of the admin, read
 * from the cache of the web like on every page: with the api down it answers 200 with the last good ones (NFR4).
 */
export default async function ContactRoute({ params }: ContactRouteProps) {
  // Request time before any read of the settings (ADR-0002).
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [settings, t, tPages, tSeo] = await Promise.all([
    getSiteSettings(),
    getTranslations({ locale, namespace: 'Contact' }),
    getTranslations({ locale, namespace: 'InfoPages' }),
    getTranslations({ locale, namespace: 'Seo' }),
  ]);

  return (
    <>
      <JsonLd
        data={siteGraphLd({
          brandName: settings.brandName,
          telephone: telephoneOf(settings.contactChannels),
          email: settings.contactInfo.email ?? undefined,
          address: settings.contactInfo.address ?? undefined,
          webPage: contactWebPageLd(locale, {
            title: t('metaTitle'),
            description: t('metaDescription'),
            home: tSeo('home'),
            name: tPages('name.contact'),
          }),
        })}
      />
      {/* No photo behind the header: its bar is solid, as on the policies. */}
      <main className={styles.page} data-header="solid">
        <ContactPage settings={settings} message={openingMessage(settings, locale)} />
      </main>
    </>
  );
}
