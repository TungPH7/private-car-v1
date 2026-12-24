import { useTranslations } from 'next-intl';

import { type PriceCardText, usePriceCards } from '~/features/routes/components/use-price-cards';
import { type PlaceRef, type RoutePrice, type VehicleType } from '~/lib/routes/route-schema';

/** How many passengers each car fits, as the strings `RoutePage.fits` say: the people drawn on its card (AC12). */
const PASSENGERS: Readonly<Record<VehicleType, number>> = { 'seat-4': 3, 'seat-7': 6 };

/** The card of one car on a route page. */
export interface RoutePriceCardText extends PriceCardText {
  /** 3 or 6: how many icons of one person its corner has. */
  readonly passengers: number;
}

/** The text of the prices of a route page, in the language of the page. */
export interface RoutePricesText {
  /** The H2, "Prices: {from} to {to}". */
  readonly title: string;
  /** "Price per car, not per person." */
  readonly note: string;
  /** One card per car with a price, in the order of the api. */
  readonly cards: readonly RoutePriceCardText[];
  readonly bookByChat: string;
}

/** The text of the prices of a route page (USR-ROUT02.9–.12 of PCAR-140; AC12). */
export function useRoutePrices(
  origin: PlaceRef,
  destination: PlaceRef,
  prices: readonly RoutePrice[],
  vndPerUsd: number | null,
): RoutePricesText {
  const t = useTranslations('RoutePage');
  const cards = usePriceCards(prices, vndPerUsd);

  return {
    title: t('pricesTitle', { from: origin.name, to: destination.name }),
    note: t('priceNote'),
    cards: cards.map((card) => ({ ...card, passengers: PASSENGERS[card.vehicleType] })),
    bookByChat: t('bookByChat'),
  };
}
