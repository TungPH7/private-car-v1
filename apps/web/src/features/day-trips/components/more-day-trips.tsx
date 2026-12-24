import { useId } from 'react';

import { TourCard } from '~/features/day-trips/components/tour-card';
import { CARD_ROW_SIZES, CardRow } from '~/features/routes/components/card-row';
import { type TourSummary } from '~/lib/tours/tour-schema';

import styles from './more-day-trips.module.css';

export interface MoreDayTripsProps {
  /** The H2 of the section, "More day trips from {city}", in the language of the page. */
  readonly title: string;
  /** The other day trips from the same city, at most 3, in the order of the admin. */
  readonly tours: readonly TourSummary[];
  /** The exchange rate of the admin, or `null` when it has none: the cards show VND only. */
  readonly vndPerUsd: number | null;
  /** The space above the section, which the page sets, so that a section that is not there leaves none. */
  readonly className?: string | undefined;
}

/**
 * The other day trips from the same city at the end of the page of a tour (USR-TRIP02.26; AC21 of PCAR-104): a section
 * named by its H2, with the cards of the list of day trips. Nothing with no other day trip. A server component.
 */
export function MoreDayTrips({ title, tours, vndPerUsd, className }: MoreDayTripsProps) {
  const titleId = useId();

  if (tours.length === 0) return null;

  return (
    <section className={className} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <CardRow
        label={title}
        items={tours}
        renderCard={(tour) => (
          <TourCard tour={tour} vndPerUsd={vndPerUsd} headingLevel={3} sizes={CARD_ROW_SIZES} />
        )}
      />
    </section>
  );
}
