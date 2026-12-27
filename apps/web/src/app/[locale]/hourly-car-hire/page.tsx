import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { defaultLocale, isLocale } from '~/config/i18n';
import { HourlyHire } from '~/features/hourly-hire/components/hourly-hire';
import { TripBooking } from '~/features/trip-booking/components/trip-booking';
import { packageOptions } from '~/features/trip-booking/model/trip-options';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { openingMessage } from '~/lib/chat/opening-message';
import { buildContactLinks, telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';
import { getHourlyPackages } from '~/lib/tours/get-hourly-packages';
import { hourlyHireWebPageLd } from '~/lib/tours/hourly-hire-seo';
import { HOURLY_CAR_HIRE_HREF } from '~/lib/tours/tour-href';

import styles from './page.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/**
 * The metadata of the hourly car hire (USR-TRIP03 of the SEO section of the SPEC of Epic PCAR-104): its title and meta
 * description word for word, the title joined to the brand by the template of the layout; the canonical of the page
 * itself, and hreflang to the six languages with `x-default` to `/en`, as a package has no language; and the shared
 * image of the language of PCAR-8, with its alt. With no package the page still answers 200, with `noindex, follow`
 * while the host is indexed, and no canonical or hreflang (AC11); the first package lifts it within the 30 seconds of
 * the webhook, as the packages sit in the cache under the tag `routes`.
 */
export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // Request time before any read of the env or of the packages (ADR-0002).
  await connection();
  const { locale } = await params;
  const current = isLocale(locale) ? locale : defaultLocale;
  const [hourlyPackages, t, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getHourlyPackages(),
    getTranslations({ locale: current, namespace: 'HourlyHire' }),
    getTranslations({ locale: current, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  return buildPageMetadata({
    locale: current,
    brandName,
    title: t('metaTitle'),
    description: t('metaDescription'),
    pathname: HOURLY_CAR_HIRE_HREF,
    images: openGraph?.images,
    imageAlt: tSeo('ogImageAlt', { brand: brandName }),
    indexing: env.SITE_INDEXING,
    empty: hourlyPackages === null || hourlyPackages.packages.length === 0,
  });
}

/**
 * The page of the hourly car hire `/{locale}/hourly-car-hire` (USR-TRIP03 of docs/specs/PCAR-104/design.md): one price
 * list for Hue, Da Nang and Hoi An, with a card per package in the order of the admin (AC11), the form that opens
 * WhatsApp with a message about the package chosen (AC12), what the price includes, and the call to action with the
 * chat buttons; or, with no package, the state that says so, with the chat buttons, and still 200 (AC11).
 *
 * The packages come from the cache of the web, or from the last good ones when the api fails (NFR3). When the web has
 * never read them, the page throws, so `error.tsx` answers 500 with noindex, rather than a page "with no package" that
 * Google would keep. Its title, meta description, canonical, hreflang and noindex are `generateMetadata` above, and its
 * JSON-LD is the one graph below (USR-TRIP03 of the SEO section of the SPEC).
 */
export default async function HourlyCarHirePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  // Request time before any read of the packages (ADR-0002): with no api to read, `next build` must not prerender it.
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [hourlyPackages, settings, t, tRoutePage, tSeo] = await Promise.all([
    getHourlyPackages(),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'HourlyHire' }),
    getTranslations({ locale, namespace: 'RoutePage' }),
    getTranslations({ locale, namespace: 'Seo' }),
  ]);
  if (hourlyPackages === null) {
    throw new Error('Hourly car hire: the web has never read the hourly packages');
  }
  const { packages, vndPerUsd } = hourlyPackages;

  return (
    <>
      {/* USR-TRIP03 "Technical": the one JSON-LD of the page, a @graph of the Organization, the WebSite and, while there
          is a package, its WebPage, the BreadcrumbList Home → Hourly car hire, and the Product with one Offer per
          package and car with a price, in VND as the page shows it. */}
      <JsonLd
        data={siteGraphLd({
          brandName: settings.brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage:
            packages.length > 0
              ? hourlyHireWebPageLd(locale, packages, {
                  title: t('metaTitle'),
                  description: t('metaDescription'),
                  // The words of the H1 alone, without the tags of its highlight and its line breaks.
                  heading: t.markup('title', { accent: (chunks) => chunks, wbr: () => '' }),
                  home: tSeo('home'),
                  hourlyHire: t('eyebrow'),
                  offer: ({ hours, kmLimit }, vehicleType) => ({
                    name: t('offerName', {
                      hours,
                      km: kmLimit,
                      car: tRoutePage(`offer.${vehicleType}.name`),
                    }),
                    description: tRoutePage(`offer.${vehicleType}.description`),
                  }),
                })
              : undefined,
        })}
      />
      {/* No photo behind the header: its bar is solid, as on the route list (USR-TRIP03.1). */}
      <main className={styles.page} data-header="solid">
        <HourlyHire
          packages={packages}
          vndPerUsd={vndPerUsd}
          // The channels of the configuration with a well-formed value, as in the footer (AC31 of PCAR-8).
          contactLinks={buildContactLinks(settings.contactChannels, {
            message: openingMessage(settings, locale),
          })}
        >
          {/* USR-TRIP03.14–.20: with no WhatsApp number, nothing and no space for it. */}
          <TripBooking
            className={styles.form}
            locale={locale}
            title={t('bookingTitle')}
            options={packageOptions(packages)}
            location="hourly_hire_form"
          />
        </HourlyHire>
      </main>
    </>
  );
}
