import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { defaultLocale, isLocale } from '~/config/i18n';
import { PolicyPage } from '~/features/info-pages/components/policy-page';
import { getInfoPage } from '~/lib/info-pages/get-info-page';
import { infoPageHref, type PolicyCode } from '~/lib/info-pages/info-page-schema';
import { infoPageWebPageLd } from '~/lib/info-pages/info-page-seo';
import { fillBrand } from '~/lib/markdown/fill-brand';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import styles from './page.module.css';

// What the routes of the three policies share: `/{locale}/cancellation-policy`, `/{locale}/privacy-policy` and
// `/{locale}/terms` (USR-INFO05 of Epic PCAR-152). Each `page.tsx` only names its policy.

export interface PolicyRouteProps {
  params: Promise<{ locale: string }>;
}

/**
 * The metadata of a policy (SEO section of the SPEC of Epic PCAR-152; AC5, AC28): its fixed title, joined to the brand by
 * the template of the layout; the meta description of the admin; the canonical of the page itself; hreflang to the
 * languages with a text, and `x-default` to `/en`; and the shared image of the language. While the admin has no text in
 * the language of the page, it shows the English one with `noindex, follow` and no canonical or hreflang; the first text
 * lifts it within the 30 seconds of the webhook.
 */
export async function policyMetadata(
  page: PolicyCode,
  { params }: PolicyRouteProps,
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
  return buildPageMetadata({
    locale: current,
    brandName,
    title: t(`metaTitle.${page}`),
    description: fillBrand(content?.seoDescription ?? '', brandName),
    pathname: infoPageHref(page),
    languages: content?.locales ?? [],
    images: openGraph?.images,
    imageAlt: tSeo('ogImageAlt', { brand: brandName }),
    indexing: env.SITE_INDEXING,
    empty: content?.contentLocale !== current,
  });
}

/**
 * A policy in the language of the URL. Its text comes from the cache of the web, or from the last good answer when the
 * api fails. When the web has never read it, the page throws, so `error.tsx` answers 500 with noindex, rather than an
 * empty page that Google would keep (NFR4). Its JSON-LD has the WebPage and the breadcrumb only when the page is indexed.
 */
export async function PolicyRoute({ page, params }: PolicyRouteProps & { page: PolicyCode }) {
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
  if (content === null) throw new Error(`Policy: the web has never read the page ${page}`);
  const { brandName } = settings;

  return (
    <>
      <JsonLd
        data={siteGraphLd({
          brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage:
            content.contentLocale === locale
              ? infoPageWebPageLd(locale, page, {
                  title: t(`metaTitle.${page}`),
                  description: fillBrand(content.seoDescription, brandName),
                  home: tSeo('home'),
                  name: t(`name.${page}`),
                })
              : undefined,
        })}
      />
      {/* No photo behind the header: its bar is solid, as on the route list. */}
      <main className={styles.page} data-header="solid">
        <PolicyPage page={page} content={content} brandName={brandName} />
      </main>
    </>
  );
}
