import { ClockIcon, PinIcon } from '~/components/icon';
import { useTourHero } from '~/features/day-trips/components/use-tour-hero';
import { DetailHero } from '~/features/routes/components/detail-hero';
import { DAY_TRIPS_HREF } from '~/lib/tours/tour-href';
import { type TourDetail } from '~/lib/tours/tour-schema';

export interface TourHeroProps {
  readonly tour: TourDetail;
  /** The exchange rate of the admin, or `null` when it has none: the "from" price is in VND only. */
  readonly vndPerUsd: number | null;
}

/**
 * The top of a tour page (USR-TRIP02.2–.7; AC4): the top of a route page with the cover of the tour, whose alt is the
 * name of the tour, the link back to the tour list, the name of the tour as the one H1, the "from" price, the duration
 * and the hotel pickup in the start city, and a chip per car with a price.
 */
export function TourHero({ tour, vndPerUsd }: TourHeroProps) {
  const text = useTourHero(tour, vndPerUsd);

  return (
    <DetailHero
      cover={tour.coverImage}
      coverAlt={tour.name}
      backHref={DAY_TRIPS_HREF}
      backLabel={text.backLabel}
      title={tour.name}
      fromLabel={text.fromLabel}
      fromPrice={text.fromPrice}
      facts={[
        { key: 'duration', icon: <ClockIcon />, label: text.duration },
        { key: 'pickup', icon: <PinIcon />, label: text.hotelPickup },
      ]}
      chips={text.chips}
    />
  );
}
