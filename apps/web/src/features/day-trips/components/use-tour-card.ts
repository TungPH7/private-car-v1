import { useFormatter, useTranslations } from 'next-intl';

import { type RouteCardPrice } from '~/features/routes/components/use-route-card';
import { useRoutePrice } from '~/features/routes/components/use-route-price';
import { formatHoursAndMinutes } from '~/lib/routes/money';
import { type TourSummary } from '~/lib/tours/tour-schema';

/** The text of the card of a day trip, in the language of the page. */
export interface TourCardText {
  /** The start city and the duration, as "From Hue · ≈ 8 hours". */
  readonly meta: string;
  /** One price per car with a price, in the order of the api; a car with no price has none (AC1). */
  readonly prices: readonly RouteCardPrice[];
}

/**
 * The text of the card of a day trip (USR-TRIP01.9–.10): the start city and the duration, and the price of each car,
 * from the tour and the exchange rate of the api, in the numbers and words of the language of the page. The labels of
 * the cars and the USD price, there only when the admin has set a rate, are the ones of the route cards.
 */
export function useTourCard(tour: TourSummary, vndPerUsd: number | null): TourCardText {
  const t = useTranslations('DayTrips');
  const tRoutes = useTranslations('Routes');
  const format = useFormatter();
  const priceOf = useRoutePrice(vndPerUsd);

  return {
    meta: t('startAndDuration', {
      city: tour.startPlace.name,
      duration: formatHoursAndMinutes(format, tour.durationMinutes),
    }),
    prices: tour.prices.map(({ vehicleType, vnd }) => {
      const { vndParts, usd } = priceOf(vnd);
      return { vehicleType, label: tRoutes(`vehicle.${vehicleType}`), vndParts, usd };
    }),
  };
}
