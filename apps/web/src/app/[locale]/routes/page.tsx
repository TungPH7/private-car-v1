import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { defaultLocale, isLocale, type Locale, localeSettings, locales } from '~/config/i18n';
import { CtaBand } from '~/features/routes/components/cta-band';
import { RouteList } from '~/features/routes/components/route-list';
import { RoutesIntro } from '~/features/routes/components/routes-intro';
import { getRouteList } from '~/lib/routes/get-route-list';
import { type RouteListResponse } from '~/lib/routes/route-schema';
import { localizedUrl } from '~/lib/seo/alternates';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { openingMessage } from '~/lib/chat/opening-message';
import { buildContactLinks, telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import styles from './page.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/** The id of the H1, which names the list of cards. */
const TITLE_ID = 'routes-title';

/** The logical hrefs of the home page and of the route list, under the prefix of each language. */
const HOME_HREF = '/';
const ROUTES_HREF = '/routes';

/** Whether the list of a language has a visible route, so that the page is indexed (AC14). */
function hasRoutes(list: RouteListResponse | null): list is RouteListResponse {
  return list !== null && list.routes.length > 0;
}

/**
 * The languages in which the route list is indexed, its hreflang: those with a visible route, as the api lists them
 * (AC14), and always the language of the page itself when it has one, since each version lists itself.
 */
function indexedLocalesOf(list: RouteListResponse, current: Locale): Locale[] {
  return locales.filter((locale) => locale === current || list.localesWithRoutes.includes(locale));
}

/**
 * The metadata of the route list (USR-ROUT01 of the SEO section of the SPEC of PCAR-52): its title and meta description
 * word for word, the title joined to the brand by the template of the layout; the canonical of the page itself, and
 * hreflang to the languages with a visible route only, with `x-default` to `/en` when `/en` has one; and the shared
 * image of the language of PCAR-8, with its alt. A language with no visible route still answers 200, with
 * `noindex, follow` while the host is indexed, and no canonical or hreflang (AC14); the first route that shows there
 * lifts it within the 30 seconds of the webhook, as the list sits in the cache under the tag `routes`.
 */
export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // Request time before any read of the env or of the routes (ADR-0002).
  await connection();
  const { locale } = await params;
  const current = isLocale(locale) ? locale : defaultLocale;
  const [list, t, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getRouteList(current),
    getTranslations({ locale: current, namespace: 'Routes' }),
    getTranslations({ locale: current, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  return buildPageMetadata({
    locale: current,
    brandName,
    title: t('metaTitle'),
    description: t('metaDescription'),
    pathname: ROUTES_HREF,
    images: openGraph?.images,
    imageAlt: tSeo('ogImageAlt', { brand: brandName }),
    indexing: env.SITE_INDEXING,
    ...(hasRoutes(list) ? { languages: indexedLocalesOf(list, current) } : { empty: true }),
  });
}

/**
 * The route list `/{locale}/routes` (USR-ROUT01 of docs/specs/PCAR-52/design.md): the label, the H1 and the description,
 * then one card per visible route of the language in the order of the admin (AC13), and the call to action with the
 * chat buttons; or, with no visible route, the state that says so, with the chat buttons, and still 200 (AC14).
 *
 * The routes come from the cache of the web, or from the last good list when the api fails (AC22). When the web has
 * never read a list, the page throws, so `error.tsx` answers 500 with noindex, rather than a page "with no route" that
 * Google would keep (NFR3, SEO section of the SPEC). Its title, meta description, canonical, hreflang and noindex are
 * `generateMetadata` above, and its JSON-LD is the one graph below (USR-ROUT01 of the SEO section of the SPEC).
 */
export default async function RoutesPage({ params }: { params: Promise<{ locale: string }> }) {
  // Request time before any read of the routes (ADR-0002): the page and its layout render side by side, so without it
  // `next build` would try the list in a prerender, with no api to read.
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [list, settings, t, tSeo] = await Promise.all([
    getRouteList(locale),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'Routes' }),
    getTranslations({ locale, namespace: 'Seo' }),
  ]);
  if (list === null) {
    throw new Error(`Route list: the web has never read the routes of ${locale}`);
  }
  // The channels of the configuration with a well-formed value, as in the footer (AC31 of PCAR-8).
  const contactLinks = buildContactLinks(settings.contactChannels, {
    message: openingMessage(settings, locale),
  });
  const routesUrl = localizedUrl(locale, ROUTES_HREF);

  return (
    <>
      {/* USR-ROUT01 "Technical": the one JSON-LD of the page, a @graph of the Organization, the WebSite and, while the
          page is indexed, its CollectionPage, named by the title and the meta description of the page, and the
          BreadcrumbList Home → Routes. No ItemList. */}
      <JsonLd
        data={siteGraphLd({
          brandName: settings.brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage: hasRoutes(list)
            ? {
                type: 'CollectionPage',
                url: routesUrl,
                name: t('metaTitle'),
                description: t('metaDescription'),
                inLanguage: localeSettings[locale].languageTag,
                breadcrumb: [
                  { name: tSeo('home'), url: localizedUrl(locale, HOME_HREF) },
                  { name: t('eyebrow'), url: routesUrl },
                ],
              }
            : undefined,
        })}
      />
      {/* No photo behind the header: its bar is solid, as on the error pages (USR-ROUT01.1). */}
      <main className={styles.page} data-header="solid">
        <RoutesIntro titleId={TITLE_ID} />
        {/* USR-ROUT01.5, or USR-ROUT01.12 with no route */}
        <div className={styles.list}>
          <RouteList
            routes={list.routes}
            vndPerUsd={list.vndPerUsd}
            contactLinks={contactLinks}
            labelledBy={TITLE_ID}
          />
        </div>
        {/* USR-ROUT01.13: under the cards only; the state with no route has its own chat buttons. */}
        {list.routes.length > 0 ? (
          <div className={styles.cta}>
            <CtaBand
              title={t('ctaTitle')}
              text={t('ctaText')}
              contactLinks={contactLinks}
              location="routes_cta"
            />
          </div>
        ) : null}
      </main>
    </>
  );
}
