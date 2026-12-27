import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound, permanentRedirect } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { isLocale, type Locale } from '~/config/i18n';
import { PageChatMessage } from '~/features/chat-chooser/components/page-chat-message';
import { AirportPickup } from '~/features/routes/components/airport-pickup';
import { ContactBar } from '~/features/routes/components/contact-bar';
import { CtaBand } from '~/features/routes/components/cta-band';
import { MoreRoutes } from '~/features/routes/components/more-routes';
import { ReturnTripLink } from '~/features/routes/components/return-trip-link';
import { RouteContents } from '~/features/routes/components/route-contents';
import { RouteHero } from '~/features/routes/components/route-hero';
import { RouteIncluded } from '~/features/routes/components/route-included';
import { RouteJourney } from '~/features/routes/components/route-journey';
import { RoutePrices } from '~/features/routes/components/route-prices';
import { RouteSummary } from '~/features/routes/components/route-summary';
import { routeContents } from '~/features/routes/model/route-contents';
import { getRoute, type RouteLookup } from '~/lib/routes/get-route';
import { getRouteList } from '~/lib/routes/get-route-list';
import { findMoreRoutes, findReturnTrip } from '~/lib/routes/route-links';
import { type RouteDetailResponse } from '~/lib/routes/route-schema';
import { routeHref, routeHrefs, routeWebPageLd } from '~/lib/routes/route-seo';
import { localizedPathname } from '~/lib/seo/alternates';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { routeShareImage } from '~/lib/seo/share-image';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { routeOpeningMessage } from '~/lib/chat/opening-message';
import { buildContactLinks, channelOrderOf, telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import styles from './page.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/**
 * The route of a lookup that found it, at the slug of the URL:
 *  - a slug the api does not know, a hidden route or a language with no published translation: the 404 page,
 *    USR-ERR01, with a 404 status and noindex, and no canonical or hreflang (AC27);
 *  - an old slug, which the api answers with the route at its current slug: a 308 to the URL of the current slug, in
 *    the same language (AC30, NFR18), before the first byte, as no `<Suspense>` wraps the page (ADR-0002).
 */
function foundAtSlug(locale: Locale, slug: string, lookup: RouteLookup): RouteDetailResponse {
  if (lookup.status === 'not-found') notFound();
  const { route } = lookup.data;
  if (route.slug !== slug) permanentRedirect(localizedPathname(locale, routeHref(route.slug)));
  return lookup.data;
}

/**
 * The metadata of a route page (USR-ROUT02 of the SEO section of the SPEC of PCAR-52; AC26): the title and the meta
 * description of the translation, the title joined to the brand by the template of the layout; the canonical of the
 * page itself, and hreflang to each published translation by its own slug, with `x-default` to the `/en` version
 * when there is one; and the Open Graph of the page, whose image is the cover of the route with its alt, or the shared
 * image of the language of PCAR-8 with its own alt for a route with no cover. A route the page answers with a 404 or a
 * 308 has the metadata of that answer instead. While the web has never read the route, the page itself answers 500
 * with noindex (NFR3), and this adds nothing to the metadata of the layout.
 */
export async function generateMetadata(
  { params }: { params: Promise<{ locale: string; slug: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // Request time before any read of the env or of the route (ADR-0002).
  await connection();
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const [lookup, t, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getRoute(locale, slug),
    getTranslations({ locale, namespace: 'RoutePage' }),
    getTranslations({ locale, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  if (lookup === null) return {};
  const { route } = foundAtSlug(locale, slug, lookup);
  const shareImage = routeShareImage({
    cover: route.coverImage,
    coverAlt: t('coverAlt', { from: route.origin.name, to: route.destination.name }),
    siteImages: openGraph?.images,
    siteImageAlt: tSeo('ogImageAlt', { brand: brandName }),
  });
  return buildPageMetadata({
    locale,
    brandName,
    title: route.seoTitle,
    description: route.seoDescription,
    pathname: routeHref(route.slug),
    hrefs: routeHrefs(route),
    images: shareImage.images,
    imageAlt: shareImage.alt,
    indexing: env.SITE_INDEXING,
  });
}

/**
 * The page of a route `/{locale}/routes/{slug}` (USR-ROUT02 of docs/specs/PCAR-52/design.md): the cover and the top of
 * the page, with the name of the route as the one H1, the "from" price, the time and the distance (AC16); the summary
 * sentence the web builds and the intro of the admin (AC16), with the list of the sections of the page on their right
 * from 900px (AC9, AC10 of PCAR-140); the price of each car with a price, in VND and about how much in USD, with the chat
 * buttons under them from 900px (AC12 of PCAR-140); what the price includes and does not (AC13 of PCAR-140), the airport
 * pickup when the route starts at an airport (AC14 of PCAR-140), and the stops along the way (AC15 of PCAR-140).
 * Each of the last three is in the HTML of the server, and gone, with no empty space, when its data is empty (AC31). At
 * its end (AC20), the link to the way back when it shows in the language, at most 3 other routes from the same origin,
 * and the call to action with the chat buttons; below 900px, the contact bar fixed at the bottom of the screen (AC21).
 * The way back and the other routes come from the list of the same language, in the order of the admin: with no list
 * yet, the page still answers, with neither.
 *
 * No column holds every block (section "Khung trang" of docs/specs/PCAR-140/plan.md): each block has its own column of
 * 1200px, its margin and the space above it, so a block may lie on a band from edge to edge.
 *
 * The route comes from the cache of the web, or from the last good page of that language and slug when the api fails
 * (AC22). A slug the api does not know, a hidden route or a language with no published translation is `not-found`: the
 * 404 page of Lantern Drivers, USR-ERR01, with a 404 status and noindex (AC27), and an old slug answers 308 to the
 * current one (AC30). When the web has never read the route, the page throws, so `error.tsx` answers 500 with noindex
 * (NFR3). Its title, meta description, canonical, hreflang and Open Graph are `generateMetadata` above, and its JSON-LD
 * is the one graph below (USR-ROUT02 of the SEO section of the SPEC, Story PCAR-73).
 */
export default async function RoutePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  // Request time before any read of the route (ADR-0002): with no api to read, `next build` must not prerender it.
  await connection();
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [lookup, list, settings, t, tPage, tRoutes, tSeo, tMessage] = await Promise.all([
    getRoute(locale, slug),
    getRouteList(locale),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'RouteEnd' }),
    getTranslations({ locale, namespace: 'RoutePage' }),
    getTranslations({ locale, namespace: 'Routes' }),
    getTranslations({ locale, namespace: 'Seo' }),
    getTranslations({ locale, namespace: 'MessageBar.message' }),
  ]);
  if (lookup === null) {
    throw new Error(`Route page: the web has never read the route ${locale}/${slug}`);
  }

  const { route, vndPerUsd } = foundAtSlug(locale, slug, lookup);
  // The channels of the configuration with a well-formed value, as in the footer (AC31 of PCAR-8).
  // They open with the message of this route, and the contact bar has the order of the language (AC14, AC16 of PCAR-152).
  const message = routeOpeningMessage(settings, locale, route, tMessage);
  const contactLinks = buildContactLinks(settings.contactChannels, { message });
  const contactBarLinks = buildContactLinks(settings.contactChannels, {
    message,
    order: channelOrderOf(locale),
  });
  const otherRoutes = list?.routes ?? [];
  const returnTrip = findReturnTrip(otherRoutes, route);
  const moreRoutes = findMoreRoutes(otherRoutes, route);

  return (
    <>
      {/* USR-ROUT02 "Technical": the one JSON-LD of the page, a @graph of the Organization, the WebSite, the WebPage of
          the translation, the BreadcrumbList Home → Routes → the route, the ImageObject of the cover when there is one,
          and the Product with one Offer per car with a price, in VND as the page shows it (AC26, AC31). */}
      <JsonLd
        data={siteGraphLd({
          brandName: settings.brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage: routeWebPageLd(locale, route, {
            home: tSeo('home'),
            routes: tRoutes('eyebrow'),
            offer: (vehicleType) => ({
              name: tPage(`offer.${vehicleType}.name`),
              description: tPage(`offer.${vehicleType}.description`),
            }),
          }),
        })}
      />
      {/* The cover lies behind the glass header, as the photo of the hero of the home page does (USR-ROUT02.1). */}
      <main className={styles.main}>
        {/* USR-ROUT02.2–.7 */}
        <RouteHero route={route} vndPerUsd={vndPerUsd} />
        {/* USR-ROUT02.8, then .22 */}
        <div className={styles.summary}>
          <RouteSummary route={route} vndPerUsd={vndPerUsd} />
          <RouteContents sections={routeContents(route, moreRoutes)} />
        </div>
        {/* USR-ROUT02.9–.12 */}
        <RoutePrices
          origin={route.origin}
          destination={route.destination}
          prices={route.prices}
          vndPerUsd={vndPerUsd}
          contactLinks={contactLinks}
        />
        {/* USR-ROUT02.13, .14 */}
        <RouteIncluded included={route.included} excluded={route.excluded} />
        {/* USR-ROUT02.15 */}
        <AirportPickup origin={route.origin} pickup={route.airportPickup} />
        {/* USR-ROUT02.16 */}
        <RouteJourney origin={route.origin} destination={route.destination} stops={route.stops} />
        {/* USR-ROUT02.17 */}
        {returnTrip === null ? null : (
          <div className={styles.block}>
            <ReturnTripLink route={returnTrip} />
          </div>
        )}
        {/* USR-ROUT02.18 */}
        <MoreRoutes origin={route.origin} routes={moreRoutes} vndPerUsd={vndPerUsd} />
        {/* USR-ROUT02.19: with no channel, no band and no space for it. */}
        {contactLinks.length > 0 ? (
          <div className={styles.cta}>
            <CtaBand
              title={t('ctaTitle')}
              text={t('ctaText')}
              contactLinks={contactLinks}
              location="route_cta"
              narrowActions
            />
          </div>
        ) : null}
      </main>
      {/* USR-ROUT02.21: below 900px, after the main content, as a landmark of its own. */}
      <ContactBar contactLinks={contactBarLinks} location="route_contact_bar" />
      <PageChatMessage message={message} />
    </>
  );
}
