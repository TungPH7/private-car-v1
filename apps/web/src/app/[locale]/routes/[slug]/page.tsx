import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { isLocale } from '~/config/i18n';
import { AirportPickup } from '~/features/routes/components/airport-pickup';
import { Checklist } from '~/features/routes/components/checklist';
import { ContactBar } from '~/features/routes/components/contact-bar';
import { CtaBand } from '~/features/routes/components/cta-band';
import { MoreRoutes } from '~/features/routes/components/more-routes';
import { PriceCards } from '~/features/routes/components/price-cards';
import { ReturnTripLink } from '~/features/routes/components/return-trip-link';
import { RouteHero } from '~/features/routes/components/route-hero';
import { RouteStops } from '~/features/routes/components/route-stops';
import { RouteSummary } from '~/features/routes/components/route-summary';
import { getRoute } from '~/lib/routes/get-route';
import { getRouteList } from '~/lib/routes/get-route-list';
import { findMoreRoutes, findReturnTrip } from '~/lib/routes/route-links';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import styles from './page.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/**
 * The page of a route `/{locale}/routes/{slug}` (USR-ROUT02 of docs/specs/PCAR-52/design.md): the cover and the top of
 * the page, with the name of the route as the one H1, the "from" price, the time and the distance (AC16); the summary
 * sentence the web builds and the intro of the admin (AC16); and the price of each car with a price, in VND and about
 * how much in USD (AC17, AC24, AC25), with the chat buttons beside them; what the price includes and does not (AC18),
 * the airport pickup when the route starts at an airport (AC23), and the stops along the way (AC19). Each of these
 * three is in the HTML of the server, and gone, with no empty space, when its data is empty (AC31). At its end (AC20),
 * the link to the way back when it shows in the language, at most 3 other routes from the same origin, and the call to
 * action with the chat buttons; below 900px, the contact bar fixed at the bottom of the screen (AC21). The way back and
 * the other routes come from the list of the same language, in the order of the admin: with no list yet, the page
 * still answers, with neither.
 *
 * The route comes from the cache of the web, or from the last good page of that language and slug when the api fails
 * (AC22). A slug the api does not know, a hidden route or a language with no published translation is `not-found`: the
 * 404 page of Lantern Drivers, USR-ERR01, with a 404 status and noindex (AC27). When the web has never read the route,
 * the page throws, so `error.tsx` answers 500 with noindex (NFR3). The title, meta description, JSON-LD, canonical,
 * hreflang and the 308 of an old slug are Story PCAR-73, "SEO của trang tuyến".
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

  const [lookup, list, settings, t] = await Promise.all([
    getRoute(locale, slug),
    getRouteList(locale),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'RouteEnd' }),
  ]);
  if (lookup === null) {
    throw new Error(`Route page: the web has never read the route ${locale}/${slug}`);
  }
  if (lookup.status === 'not-found') notFound();

  const { route, vndPerUsd } = lookup.data;
  // The channels of the configuration with a well-formed value, as in the footer (AC31 of PCAR-8).
  const contactLinks = buildContactLinks(settings.contactChannels);
  const otherRoutes = list?.routes ?? [];

  return (
    <>
      {/* The cover lies behind the glass header, as the photo of the hero of the home page does (USR-ROUT02.1). */}
      <main>
        {/* USR-ROUT02.2–.7 */}
        <RouteHero route={route} vndPerUsd={vndPerUsd} />
        <div className={styles.content}>
          {/* USR-ROUT02.8 */}
          <RouteSummary route={route} vndPerUsd={vndPerUsd} />
          {/* USR-ROUT02.9–.12 */}
          <div className={styles.prices}>
            <PriceCards route={route} vndPerUsd={vndPerUsd} contactLinks={contactLinks} />
          </div>
          {/* USR-ROUT02.13, .14 */}
          <Checklist className={styles.block} included={route.included} excluded={route.excluded} />
          {/* USR-ROUT02.15 */}
          <AirportPickup
            className={styles.block}
            origin={route.origin}
            pickup={route.airportPickup}
          />
          {/* USR-ROUT02.16 */}
          <RouteStops
            className={styles.block}
            origin={route.origin}
            destination={route.destination}
            stops={route.stops}
          />
          {/* USR-ROUT02.17 */}
          <ReturnTripLink className={styles.block} route={findReturnTrip(otherRoutes, route)} />
          {/* USR-ROUT02.18 */}
          <MoreRoutes
            className={styles.block}
            origin={route.origin}
            routes={findMoreRoutes(otherRoutes, route)}
            vndPerUsd={vndPerUsd}
          />
          {/* USR-ROUT02.19: with no channel, no band and no space for it. */}
          {contactLinks.length > 0 ? (
            <div className={styles.cta}>
              <CtaBand
                title={t('ctaTitle')}
                text={t('ctaText')}
                contactLinks={contactLinks}
                location="route_cta"
              />
            </div>
          ) : null}
        </div>
      </main>
      {/* USR-ROUT02.21: below 900px, after the main content, as a landmark of its own. */}
      <ContactBar contactLinks={contactLinks} />
    </>
  );
}
