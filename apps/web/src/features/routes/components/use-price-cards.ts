import { useTranslations } from 'next-intl';

import { type RoutePriceText, useRoutePrice } from '~/features/routes/components/use-route-price';
import { type RoutePrice, type VehicleType } from '~/lib/routes/route-schema';

/** The card of one car with a price. */
export interface PriceCardText {
  readonly vehicleType: VehicleType;
  /** "4 seats", "7 seats". */
  readonly label: string;
  readonly price: RoutePriceText;
  /** "Fits up to 3 passengers" or "Fits up to 6 passengers": the numbers are in the strings, not in the admin. */
  readonly fits: string;
}

/** The text of the prices of a route page or a tour page, in the language of the page. */
export interface PriceCardsText {
  /** One card per car with a price, in the order of the api (AC17, AC24). */
  readonly cards: readonly PriceCardText[];
  readonly bookByChat: string;
}

/**
 * The text of the prices of a route page (USR-ROUT02.10–.12) or of a tour page (USR-TRIP02.13, .14): a card per car with
 * a price, with its VND price and its USD price when the admin has a rate (AC25), and how many passengers it fits, 3 in
 * the 4-seat car and 6 in the 7-seat car (AC17).
 */
export function usePriceCards(
  prices: readonly RoutePrice[],
  vndPerUsd: number | null,
): PriceCardsText {
  const t = useTranslations('RoutePage');
  const tRoutes = useTranslations('Routes');
  const priceOf = useRoutePrice(vndPerUsd);

  return {
    cards: prices.map(({ vehicleType, vnd }) => ({
      vehicleType,
      label: tRoutes(`vehicle.${vehicleType}`),
      price: priceOf(vnd),
      fits: t(`fits.${vehicleType}`),
    })),
    bookByChat: t('bookByChat'),
  };
}
