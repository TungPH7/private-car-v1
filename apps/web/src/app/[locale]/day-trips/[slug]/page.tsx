import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound, permanentRedirect } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { isLocale, type Locale } from '~/config/i18n';
import { PageChatMessage } from '~/features/chat-chooser/components/page-chat-message';
import { MoreDayTrips } from '~/features/day-trips/components/more-day-trips';
import { TourHero } from '~/features/day-trips/components/tour-hero';
import { TourItinerary } from '~/features/day-trips/components/tour-itinerary';
import { TourSummary } from '~/features/day-trips/components/tour-summary';
import { findMoreDayTrips } from '~/features/day-trips/model/more-day-trips';
import { Checklist } from '~/features/routes/components/checklist';
import { ContactBar } from '~/features/routes/components/contact-bar';
import { CtaBand } from '~/features/routes/components/cta-band';
import { PriceCards } from '~/features/routes/components/price-cards';
import { TripBooking } from '~/features/trip-booking/components/trip-booking';
import { tourOption } from '~/features/trip-booking/model/trip-options';
import { localizedPathname } from '~/lib/seo/alternates';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { routeShareImage } from '~/lib/seo/share-image';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { tourOpeningMessage } from '~/lib/chat/opening-message';
import { buildContactLinks, channelOrderOf, telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';
import { getTour, type TourLookup } from '~/lib/tours/get-tour';
import { getTourList } from '~/lib/tours/get-tour-list';
import { tourHref } from '~/lib/tours/tour-href';
import { type TourDetailResponse } from '~/lib/tours/tour-schema';
import { tourHrefs, tourWebPageLd } from '~/lib/tours/tour-seo';

import styles from './page.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/**
 * The tour of a lookup that found it, at the slug of the URL:
 *  - a slug the api does not know, a hidden tour or a language with no published translation: the 404 page,
 *    USR-ERR01, with a 404 status and noindex, and no canonical or hreflang (AC8);
 *  - an old slug, which the api answers with the tour at its current slug: a 308 to the URL of the current slug, in the
 *    same language (AC9), before the first byte, as no `<Suspense>` wraps the page (ADR-0002).
 */
function foundAtSlug(locale: Locale, slug: string, lookup: TourLookup): TourDetailResponse {
  if (lookup.status === 'not-found') notFound();
  const { tour } = lookup.data;
  if (tour.slug !== slug) permanentRedirect(localizedPathname(locale, tourHref(tour.slug)));
  return lookup.data;
}

/**
 * The metadata of a tour page (USR-TRIP02 of the SEO section of the SPEC of Epic PCAR-104; AC8): the title and the meta
 * description of the translation, the title joined to the brand by the template of the layout; the canonical of the
 * page itself, and hreflang to each published translation by its own slug, with `x-default` to the `/en` version when
 * there is one; and the Open Graph of the page, whose image is the cover of the tour with its name as the alt, or the
 * shared image of the language of PCAR-8 with its own alt for a tour with no cover. A tour the page answers with a 404
 * or a 308 has the metadata of that answer instead. While the web has never read the tour, the page itself answers 500
 * with noindex (NFR3), and this adds nothing to the metadata of the layout.
 */
export async function generateMetadata(
  { params }: { params: Promise<{ locale: string; slug: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // Request time before any read of the env or of the tour (ADR-0002).
  await connection();
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const [lookup, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getTour(locale, slug),
    getTranslations({ locale, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  if (lookup === null) return {};
  const { tour } = foundAtSlug(locale, slug, lookup);
  const shareImage = routeShareImage({
    cover: tour.coverImage,
    coverAlt: tour.name,
    siteImages: openGraph?.images,
    siteImageAlt: tSeo('ogImageAlt', { brand: brandName }),
  });
  return buildPageMetadata({
    locale,
    brandName,
    title: tour.seoTitle,
    description: tour.seoDescription,
    pathname: tourHref(tour.slug),
    hrefs: tourHrefs(tour),
    images: shareImage.images,
    imageAlt: shareImage.alt,
    indexing: env.SITE_INDEXING,
  });
}

/**
 * The page of a tour `/{locale}/day-trips/{slug}` (USR-TRIP02 of docs/specs/PCAR-104/design.md): the cover and the top
 * of the page, with the name of the tour as the one H1, the "from" price, the duration and the hotel pickup (AC4); the
 * summary sentence the web builds and the intro of the admin, then the itinerary (AC5); the price of each car with a
 * price, in VND and about how much in USD, with what it covers (AC4), beside the form that opens WhatsApp with a message
 * about this tour (AC6, AC7); and what the price includes and does not (AC5).
 * The itinerary and that last block are gone, with no empty space, when their data is empty. At its end, at most 3 other
 * day trips from the same city (AC21) and the call to action with the chat buttons; below 900px, the contact bar fixed at
 * the bottom of the screen. The other day trips come from the list of the same language, in the order of the admin: with
 * no list yet, the page still answers, without them (NFR3).
 *
 * The tour comes from the cache of the web, or from the last good page of that language and slug when the api fails
 * (NFR3). A slug the api does not know, a hidden tour or a language with no published translation is `not-found`: the
 * 404 page of Lantern Drivers, USR-ERR01, with a 404 status and noindex (AC8), and an old slug answers 308 to the
 * current one (AC9). When the web has never read the tour, the page throws, so `error.tsx` answers 500 with noindex
 * (NFR3). Its title, meta description, canonical, hreflang and Open Graph are `generateMetadata` above, and its JSON-LD
 * is the one graph below.
 */
export default async function DayTripPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  // Request time before any read of the tour (ADR-0002): with no api to read, `next build` must not prerender it.
  await connection();
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [lookup, list, settings, t, tDayTrips, tRoutePage, tSeo, tMessage] = await Promise.all([
    getTour(locale, slug),
    getTourList(locale),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'DayTrip' }),
    getTranslations({ locale, namespace: 'DayTrips' }),
    getTranslations({ locale, namespace: 'RoutePage' }),
    getTranslations({ locale, namespace: 'Seo' }),
    getTranslations({ locale, namespace: 'TripBooking.message' }),
  ]);
  if (lookup === null) {
    throw new Error(`Tour page: the web has never read the tour ${locale}/${slug}`);
  }

  const { tour, vndPerUsd } = foundAtSlug(locale, slug, lookup);
  // The channels of the configuration with a well-formed value, as in the footer (AC31 of PCAR-8).
  // They open with the message of this tour, and the contact bar has the order of the language (AC14, AC16 of PCAR-152).
  const message = tourOpeningMessage(settings, locale, tour, tMessage);
  const contactLinks = buildContactLinks(settings.contactChannels, { message });
  const contactBarLinks = buildContactLinks(settings.contactChannels, {
    message,
    order: channelOrderOf(locale),
  });

  return (
    <>
      {/* USR-TRIP02 "Technical": the one JSON-LD of the page, a @graph of the Organization, the WebSite, the WebPage of
          the translation, the BreadcrumbList Home → Day trips → the tour, the ImageObject of the cover when there is
          one, and the Product with one Offer per car with a price, in VND as the page shows it. */}
      <JsonLd
        data={siteGraphLd({
          brandName: settings.brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage: tourWebPageLd(locale, tour, {
            home: tSeo('home'),
            dayTrips: tDayTrips('eyebrow'),
            offer: (vehicleType) => ({
              name: tRoutePage(`offer.${vehicleType}.name`),
              description: tRoutePage(`offer.${vehicleType}.description`),
            }),
          }),
        })}
      />
      {/* The cover lies behind the glass header, as on a route page (USR-TRIP02.1). */}
      <main>
        {/* USR-TRIP02.2–.7 */}
        <TourHero tour={tour} vndPerUsd={vndPerUsd} />
        <div className={styles.content}>
          {/* USR-TRIP02.8 */}
          <TourSummary tour={tour} vndPerUsd={vndPerUsd} />
          {/* USR-TRIP02.9–.11 */}
          <TourItinerary className={styles.block} itinerary={tour.itinerary} />
          {/* USR-TRIP02.12–.14 */}
          <div className={styles.prices}>
            <PriceCards
              title={t('pricesTitle')}
              note={t('priceNote')}
              prices={tour.prices}
              vndPerUsd={vndPerUsd}
            >
              {/* USR-TRIP02.15–.20: with no WhatsApp number, nothing and no space for it. */}
              <TripBooking
                locale={locale}
                title={t('bookingTitle')}
                options={[tourOption(tour)]}
                location="day_trip_form"
              />
            </PriceCards>
          </div>
          {/* USR-TRIP02.21, .22 */}
          <Checklist className={styles.block} included={tour.included} excluded={tour.excluded} />
          {/* USR-TRIP02.26 */}
          <MoreDayTrips
            className={styles.block}
            title={t('moreDayTripsTitle', { city: tour.startPlace.name })}
            tours={findMoreDayTrips(list?.tours ?? [], tour)}
            vndPerUsd={vndPerUsd}
          />
          {/* USR-TRIP02.23: with no channel, no band and no space for it. */}
          {contactLinks.length > 0 ? (
            <div className={styles.cta}>
              <CtaBand
                title={t('ctaTitle')}
                text={t('ctaText')}
                contactLinks={contactLinks}
                location="day_trip_cta"
              />
            </div>
          ) : null}
        </div>
      </main>
      {/* USR-TRIP02.25: below 900px, after the main content, as a landmark of its own. */}
      <ContactBar contactLinks={contactBarLinks} location="day_trip_contact_bar" />
      <PageChatMessage message={message} />
    </>
  );
}
