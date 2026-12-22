import { useFormatter, useTranslations } from 'next-intl';

import { type RoutePriceText, useRoutePrice } from '~/features/routes/components/use-route-price';
import { formatDuration } from '~/lib/routes/money';
import { lowestPrice } from '~/lib/routes/route-prices';
import { type VehicleType } from '~/lib/routes/route-schema';
import { type TourDetail } from '~/lib/tours/tour-schema';

/** The text of the top of a tour page, in the language of the page. */
export interface TourHeroText {
  readonly backLabel: string;
  /** "from", before the lowest price. */
  readonly fromLabel: string;
  /** The lowest price of the cars with a price, with USD when the admin has a rate. */
  readonly fromPrice: RoutePriceText;
  /** As `≈ 8 hours`. */
  readonly duration: string;
  /** "Hotel pickup in {city}": a string of the interface with the name of the start city. */
  readonly hotelPickup: string;
  /** One chip per car with a price, in the order of the api. */
  readonly chips: readonly { readonly key: VehicleType; readonly label: string }[];
}

/** The text of the top of a tour page (USR-TRIP02.3–.7; AC4). A car with no price has no chip and no part in "from". */
export function useTourHero(tour: TourDetail, vndPerUsd: number | null): TourHeroText {
  const t = useTranslations('DayTrip');
  const tRoutePage = useTranslations('RoutePage');
  const tRoutes = useTranslations('Routes');
  const format = useFormatter();
  const priceOf = useRoutePrice(vndPerUsd);

  return {
    backLabel: t('allDayTrips'),
    fromLabel: tRoutePage('from'),
    fromPrice: priceOf(lowestPrice(tour.prices).vnd),
    duration: formatDuration(format, tour.durationMinutes),
    hotelPickup: t('hotelPickup', { city: tour.startPlace.name }),
    chips: tour.prices.map(({ vehicleType }) => ({
      key: vehicleType,
      label: tRoutes(`vehicle.${vehicleType}`),
    })),
  };
}
