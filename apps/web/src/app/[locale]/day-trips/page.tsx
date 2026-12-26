import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { defaultLocale, isLocale, type Locale, localeSettings, locales } from '~/config/i18n';
import { TourList } from '~/features/day-trips/components/tour-list';
import { localizedUrl } from '~/lib/seo/alternates';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { openingMessage } from '~/lib/chat/opening-message';
import { buildContactLinks, telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';
import { getHourlyPackages } from '~/lib/tours/get-hourly-packages';
import { getTourList } from '~/lib/tours/get-tour-list';
import { DAY_TRIPS_HREF } from '~/lib/tours/tour-href';
import { type TourListResponse } from '~/lib/tours/tour-schema';

import styles from './page.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/** The logical href of the home page, under the prefix of each language. */
const HOME_HREF = '/';

/** Whether the list of a language has a visible tour, so that the page is indexed (AC2). */
function hasTours(list: TourListResponse | null): list is TourListResponse {
  return list !== null && list.tours.length > 0;
}

/**
 * The languages in which the list of day trips is indexed, its hreflang: those with a visible tour, as the api lists
 * them (AC2), and always the language of the page itself when it has one, since each version lists itself.
 */
function indexedLocalesOf(list: TourListResponse, current: Locale): Locale[] {
  return locales.filter((locale) => locale === current || list.localesWithTours.includes(locale));
}

/**
 * The metadata of the list of day trips (USR-TRIP01 of the SEO section of the SPEC of Epic PCAR-104): its title and meta
 * description word for word, the title joined to the brand by the template of the layout; the canonical of the page
 * itself, and hreflang to the languages with a visible tour only, with `x-default` to `/en` when `/en` has one; and the
 * shared image of the language of PCAR-8, with its alt. A language with no visible tour still answers 200, with
 * `noindex, follow` while the host is indexed, and no canonical or hreflang (AC2); the first tour that shows there lifts
 * it within the 30 seconds of the webhook, as the list sits in the cache under the tag `routes`.
 */
export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // Request time before any read of the env or of the tours (ADR-0002).
  await connection();
  const { locale } = await params;
  const current = isLocale(locale) ? locale : defaultLocale;
  const [list, t, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getTourList(current),
    getTranslations({ locale: current, namespace: 'DayTrips' }),
    getTranslations({ locale: current, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  return buildPageMetadata({
    locale: current,
    brandName,
    title: t('metaTitle'),
    description: t('metaDescription'),
    pathname: DAY_TRIPS_HREF,
    images: openGraph?.images,
    imageAlt: tSeo('ogImageAlt', { brand: brandName }),
    indexing: env.SITE_INDEXING,
    ...(hasTours(list) ? { languages: indexedLocalesOf(list, current) } : { empty: true }),
  });
}

/**
 * The list of day trips `/{locale}/day-trips` (USR-TRIP01 of docs/specs/PCAR-104/design.md): the label, the H1 and the
 * description, then one card per visible tour of the language in the order of the admin (AC1), and the call to action
 * with the chat buttons; or, with no visible tour, the state that says so, with the chat buttons, and still 200 (AC2).
 * Under either, the link to the hourly car hire while there is a package; packages the web has never read are no reason
 * to fail this page, which then has no link.
 *
 * The tours come from the cache of the web, or from the last good list when the api fails (NFR3). When the web has
 * never read a list, the page throws, so `error.tsx` answers 500 with noindex, rather than a page "with no tour" that
 * Google would keep. Its title, meta description, canonical, hreflang and noindex are `generateMetadata` above, and its
 * JSON-LD is the one graph below (USR-TRIP01 of the SEO section of the SPEC).
 */
export default async function DayTripsPage({ params }: { params: Promise<{ locale: string }> }) {
  // Request time before any read of the tours (ADR-0002): the page and its layout render side by side, so without it
  // `next build` would try the list in a prerender, with no api to read.
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [list, hourlyPackages, settings, t, tSeo] = await Promise.all([
    getTourList(locale),
    getHourlyPackages(),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'DayTrips' }),
    getTranslations({ locale, namespace: 'Seo' }),
  ]);
  if (list === null) {
    throw new Error(`Tour list: the web has never read the day trips of ${locale}`);
  }
  // The channels of the configuration with a well-formed value, as in the footer (AC31 of PCAR-8).
  const contactLinks = buildContactLinks(settings.contactChannels, {
    message: openingMessage(settings, locale),
  });
  const dayTripsUrl = localizedUrl(locale, DAY_TRIPS_HREF);

  return (
    <>
      {/* USR-TRIP01 "Technical": the one JSON-LD of the page, a @graph of the Organization, the WebSite and, while the
          page is indexed, its CollectionPage, named by the title and the meta description of the page, and the
          BreadcrumbList Home → Day trips. No ItemList. */}
      <JsonLd
        data={siteGraphLd({
          brandName: settings.brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage: hasTours(list)
            ? {
                type: 'CollectionPage',
                url: dayTripsUrl,
                name: t('metaTitle'),
                description: t('metaDescription'),
                inLanguage: localeSettings[locale].languageTag,
                breadcrumb: [
                  { name: tSeo('home'), url: localizedUrl(locale, HOME_HREF) },
                  { name: t('eyebrow'), url: dayTripsUrl },
                ],
              }
            : undefined,
        })}
      />
      {/* No photo behind the header: its bar is solid, as on the route list (USR-TRIP01.1). */}
      <main className={styles.page} data-header="solid">
        <TourList
          tours={list.tours}
          vndPerUsd={list.vndPerUsd}
          contactLinks={contactLinks}
          hasHourlyPackages={hourlyPackages !== null && hourlyPackages.packages.length > 0}
        />
      </main>
    </>
  );
}
