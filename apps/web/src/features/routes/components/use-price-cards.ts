import { useTranslations } from 'next-intl';

import { type RoutePriceText, useRoutePrice } from '~/features/routes/components/use-route-price';
import { type RouteDetail, type VehicleType } from '~/lib/routes/route-schema';

/** The card of one car with a price. */
export interface PriceCardText {
  readonly vehicleType: VehicleType;
  /** "4 seats", "7 seats". */
  readonly label: string;
  readonly price: RoutePriceText;
  /** "Fits up to 3 passengers" or "Fits up to 6 passengers": the numbers are in the strings, not in the admin. */
  readonly fits: string;
}

/** The text of the prices of a route page, in the language of the page. */
export interface PriceCardsText {
  /** The H2, "Prices: {from} to {to}", the one H2 with the names of the places (SEO section of the SPEC of PCAR-52). */
  readonly title: string;
  /** One card per car with a price, in the order of the api (AC17, AC24). */
  readonly cards: readonly PriceCardText[];
  readonly note: string;
  readonly bookByChat: string;
}

/**
 * The text of the prices of a route page (USR-ROUT02.9–.12): the H2 with the origin and the destination in the language
 * of the page, a card per car with a price, with its VND price and its USD price when the admin has a rate (AC25), and
 * how many passengers it fits, 3 in the 4-seat car and 6 in the 7-seat car (AC17).
 */
export function usePriceCards(route: RouteDetail, vndPerUsd: number | null): PriceCardsText {
  const t = useTranslations('RoutePage');
  const tRoutes = useTranslations('Routes');
  const priceOf = useRoutePrice(vndPerUsd);

  return {
    title: t('pricesTitle', { from: route.origin.name, to: route.destination.name }),
    cards: route.prices.map(({ vehicleType, vnd }) => ({
      vehicleType,
      label: tRoutes(`vehicle.${vehicleType}`),
      price: priceOf(vnd),
      fits: t(`fits.${vehicleType}`),
    })),
    note: t('priceNote'),
    bookByChat: t('bookByChat'),
  };
}
