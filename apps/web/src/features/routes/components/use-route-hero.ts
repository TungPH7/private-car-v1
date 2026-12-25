import { useFormatter, useTranslations } from 'next-intl';

import { type RoutePriceText, useRoutePrice } from '~/features/routes/components/use-route-price';
import { formatDistance, formatDuration } from '~/lib/routes/money';
import { lowestPrice } from '~/lib/routes/route-prices';
import { type RouteDetail } from '~/lib/routes/route-schema';

/** A chip under the name of the route: a car with a price, or the airport pickup. */
export interface RouteHeroChip {
  readonly key: string;
  readonly label: string;
  /** Whether it is the airport pickup, which has the plane icon of the badge of the route cards. */
  readonly isAirportPickup: boolean;
}

/** The text of the top of a route page, in the language of the page. */
export interface RouteHeroText {
  /** The alt of the cover, "Private car route from {from} to {to}" (SEO section of the SPEC of PCAR-52). */
  readonly coverAlt: string;
  /** "from", before the lowest price. */
  readonly fromLabel: string;
  /** The lowest price of the cars with a price, with USD when the admin has a rate. */
  readonly fromPrice: RoutePriceText;
  /** "per car", after the price, with or without USD (AC8 of PCAR-140). */
  readonly perCar: string;
  /** As `≈ 3 hours`. */
  readonly duration: string;
  /** As `120 km`. */
  readonly distance: string;
  /** One chip per car with a price, in the order of the api, then "Airport pickup" when the origin is an airport. */
  readonly chips: readonly RouteHeroChip[];
}

/**
 * The text of the top of a route page (USR-ROUT02.2–.7; AC16, AC24, AC25 of PCAR-52, AC5 and AC8 of PCAR-140): the alt
 * of the cover with the names of the places, the "from" price, the time and the distance as the cards of the route list
 * write them, and the chips. A car with no price has no chip and is not in the "from" price (AC24).
 */
export function useRouteHero(route: RouteDetail, vndPerUsd: number | null): RouteHeroText {
  const t = useTranslations('RoutePage');
  const tRoutes = useTranslations('Routes');
  const format = useFormatter();
  const priceOf = useRoutePrice(vndPerUsd);

  const vehicleChips = route.prices.map(({ vehicleType }) => ({
    key: vehicleType,
    label: tRoutes(`vehicle.${vehicleType}`),
    isAirportPickup: false,
  }));

  return {
    coverAlt: t('coverAlt', { from: route.origin.name, to: route.destination.name }),
    fromLabel: t('from'),
    fromPrice: priceOf(lowestPrice(route.prices).vnd),
    perCar: t('perCar'),
    duration: formatDuration(format, route.durationMinutes),
    distance: formatDistance(format, route.distanceKm),
    chips: route.origin.isAirport
      ? [
          ...vehicleChips,
          { key: 'airport-pickup', label: tRoutes('airportPickup'), isAirportPickup: true },
        ]
      : vehicleChips,
  };
}
