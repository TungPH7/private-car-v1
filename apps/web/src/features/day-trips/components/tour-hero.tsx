import { ClockIcon, PinIcon } from '~/components/icon';
import { useTourHero } from '~/features/day-trips/components/use-tour-hero';
import { DetailHero } from '~/features/routes/components/detail-hero';
import { DAY_TRIPS_HREF } from '~/lib/tours/tour-href';
import { type TourDetail } from '~/lib/tours/tour-schema';

/**
 * The width the browser asks for the cover, which spans the screen: 80% of it at every size, so a phone gets a smaller
 * LCP image too, stretched by at most 1.25 times. The plan of PCAR-104 shrinks the `sizes` of this cover when the page
 * of a tour misses a threshold of the Lighthouse check (table of risks).
 */
const COVER_SIZES = '80vw';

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
      coverSizes={COVER_SIZES}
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
