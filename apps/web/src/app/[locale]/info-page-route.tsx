import { type ReactNode } from 'react';

import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { defaultLocale, isLocale } from '~/config/i18n';
import { openingMessage } from '~/lib/chat/opening-message';
import { getInfoPage } from '~/lib/info-pages/get-info-page';
import {
  infoPageHref,
  type InfoPageCode,
  type InfoPageResponse,
} from '~/lib/info-pages/info-page-schema';
import { infoPageWebPageLd } from '~/lib/info-pages/info-page-seo';
import { fillBrand } from '~/lib/markdown/fill-brand';
import { type ImageRef } from '~/lib/routes/route-schema';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { routeShareImage } from '~/lib/seo/share-image';
import { siteGraphLd } from '~/lib/seo/structured-data';
import {
  buildContactLinks,
  type ContactLink,
  telephoneOf,
} from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import styles from './info-page-route.module.css';

// What the routes of the pages with a text of the admin share: About us and How booking works (USR-INFO01, 03) and the
// three policies (USR-INFO05 of Epic PCAR-152). Each `page.tsx` names its page and draws its text.

export interface InfoPageRouteProps {
  params: Promise<{ locale: string }>;
}

/** What a page draws: its text, and what it needs of the configuration of the site. */
export interface InfoPageView {
  readonly content: InfoPageResponse;
  readonly brandName: string;
  /** The channels that show, in the order of the footer, with the message of the language of the page (AC14). */
  readonly contactLinks: ContactLink[];
}

interface InfoPageRouteContentProps extends InfoPageRouteProps {
  page: InfoPageCode;
  /** The page has a band from edge to edge, so its blocks bring the 1200px column themselves. */
  fullWidth?: boolean;
  children: (view: InfoPageView) => ReactNode;
}

/** The photo of a page: only About us has one (AC6). */
function photoOf(page: InfoPageCode, content: InfoPageResponse | null): ImageRef | null {
  return page === 'about' ? (content?.image ?? null) : null;
}

/**
 * The metadata of an information page (SEO section of the SPEC of Epic PCAR-152; AC5, AC6, AC28): its fixed title,
 * joined to the brand by the template of the layout; the meta description of the admin; the canonical of the page
 * itself; hreflang to the languages with a text, and `x-default` to `/en`; and the photo of About us, or the shared
 * image of the language. While the admin has no text in the language of the page, it shows the English one with
 * `noindex, follow` and no canonical or hreflang; the first text lifts it within the 30 seconds of the webhook.
 */
export async function infoPageMetadata(
  page: InfoPageCode,
  { params }: InfoPageRouteProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // Request time before any read of the env or of the text (ADR-0002).
  await connection();
  const { locale } = await params;
  const current = isLocale(locale) ? locale : defaultLocale;
  const [content, t, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getInfoPage(page, current),
    getTranslations({ locale: current, namespace: 'InfoPages' }),
    getTranslations({ locale: current, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  const shareImage = routeShareImage({
    cover: photoOf(page, content),
    coverAlt: t('about.photoAlt'),
    siteImages: openGraph?.images,
    siteImageAlt: tSeo('ogImageAlt', { brand: brandName }),
  });
  return buildPageMetadata({
    locale: current,
    brandName,
    title: t(`metaTitle.${page}`),
    description: fillBrand(content?.seoDescription ?? '', brandName),
    pathname: infoPageHref(page),
    languages: content?.locales ?? [],
    images: shareImage.images,
    imageAlt: shareImage.alt,
    indexing: env.SITE_INDEXING,
    empty: content?.contentLocale !== current,
  });
}

/**
 * An information page in the language of the URL. Its text comes from the cache of the web, or from the last good answer
 * when the api fails. When the web has never read it, the page throws, so `error.tsx` answers 500 with noindex, rather
 * than an empty page that Google would keep (NFR4). Its JSON-LD has the entity of the page and the breadcrumb only when
 * the page is indexed.
 */
export async function InfoPageRoute({
  page,
  params,
  fullWidth = false,
  children,
}: InfoPageRouteContentProps) {
  // Request time before any read of the text (ADR-0002): with no api to read, `next build` must not prerender it.
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [content, settings, t, tSeo] = await Promise.all([
    getInfoPage(page, locale),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'InfoPages' }),
    getTranslations({ locale, namespace: 'Seo' }),
  ]);
  if (content === null) throw new Error(`Information page: the web has never read ${page}`);
  const { brandName } = settings;

  return (
    <>
      <JsonLd
        data={siteGraphLd({
          brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage:
            content.contentLocale === locale
              ? infoPageWebPageLd(
                  locale,
                  page,
                  {
                    title: t(`metaTitle.${page}`),
                    description: fillBrand(content.seoDescription, brandName),
                    home: tSeo('home'),
                    name: t(`name.${page}`),
                  },
                  photoOf(page, content),
                )
              : undefined,
        })}
      />
      {/* No photo behind the header: its bar is solid, as on the route list. */}
      <main
        className={fullWidth ? styles.page : `${styles.page} ${styles.column}`}
        data-header="solid"
      >
        {children({
          content,
          brandName,
          contactLinks: buildContactLinks(settings.contactChannels, {
            message: openingMessage(settings, locale),
          }),
        })}
      </main>
    </>
  );
}
