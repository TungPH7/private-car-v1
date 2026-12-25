import { useFormatter, useTranslations } from 'next-intl';

import { useRoutePrice } from '~/features/routes/components/use-route-price';
import { formatDistance, formatDuration, type VndParts } from '~/lib/routes/money';
import { type RouteSummary, type VehicleType } from '~/lib/routes/route-schema';

/**
 * What goes between the origin and the destination in the name of a card, in every language (SEO section of the SPEC
 * of PCAR-52, USR-ROUT01 [9]: "{from} → {to}" in vi and en alike). The link of the footer says it in words instead.
 */
export const ROUTE_ARROW = ' → ';

/** What goes between the time and the distance of a route, as in "≈ 3 hours · 120 km", in every language. */
export const META_SEPARATOR = ' · ';

/** The price of one car on a card: its label, the VND price, and the USD price with what a screen reader says. */
export interface RouteCardPrice {
  readonly vehicleType: VehicleType;
  readonly label: string;
  /** The number and "VND" apart: a card has "VND" on a line of its own. */
  readonly vndParts: VndParts;
  readonly usd: { readonly text: string; readonly label: string } | null;
}

/** The text of a card, in the language of the page. */
export interface RouteCardText {
  /** "origin → destination", with the names of the places in the language of the page. */
  readonly title: string;
  /** The time, as "≈ 3 hours". */
  readonly duration: string;
  /** The distance, as "120 km". */
  readonly distance: string;
  /** The time and the distance on one line, as "≈ 3 hours · 120 km". */
  readonly meta: string;
  /** The "Airport pickup" badge, or `null` when the origin is not an airport. */
  readonly badge: string | null;
  /** One price per car with a price, in the order of the api; a car with no price has none (AC24). */
  readonly prices: readonly RouteCardPrice[];
}

/**
 * The text of the card of a route (USR-ROUT01.8–.11, and USR-ROUT02.18 of PCAR-140): its name, time and distance, badge
 * and prices, from the route and the exchange rate of the api, in the numbers and words of the language of the page.
 * The USD price is there only when the admin has set a rate (AC25), as `~$46`, read as "about 46 US dollars" (AC24).
 */
export function useRouteCard(route: RouteSummary, vndPerUsd: number | null): RouteCardText {
  const t = useTranslations('Routes');
  const format = useFormatter();
  const priceOf = useRoutePrice(vndPerUsd);
  const duration = formatDuration(format, route.durationMinutes);
  const distance = formatDistance(format, route.distanceKm);

  return {
    title: `${route.origin.name}${ROUTE_ARROW}${route.destination.name}`,
    duration,
    distance,
    meta: `${duration}${META_SEPARATOR}${distance}`,
    badge: route.origin.isAirport ? t('airportPickup') : null,
    prices: route.prices.map(({ vehicleType, vnd }) => {
      const { vndParts, usd } = priceOf(vnd);
      return { vehicleType, label: t(`vehicle.${vehicleType}`), vndParts, usd };
    }),
  };
}
