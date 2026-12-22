import { useId } from 'react';

import { CarIcon } from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { useTourItinerary } from '~/features/day-trips/components/use-tour-itinerary';
import { STOP_PHOTO_SIZES } from '~/features/routes/components/route-stops';
// The stops of a route page with rows of their own (USR-TRIP02.9: "như USR-ROUT02.16"): the same H2 and line.
import styles from '~/features/routes/components/route-stops.module.css';
import { type ItineraryItem } from '~/lib/tours/tour-schema';

export interface TourItineraryProps {
  /** The rows of the itinerary, in the order of the admin. */
  readonly itinerary: readonly ItineraryItem[];
  /** The class of the section, from the page, which sets the space above it. */
  readonly className?: string | undefined;
}

/** The time of a row, before its text, so that a screen reader reads it first. */
function RowTime({ time }: { readonly time: string }) {
  return <span className="ld-timeline__time">{time}</span>;
}

/** USR-TRIP02.10, a place: its time, its photo or the ld-photo placeholder, its name and its short text. */
function PlaceRow({ row }: { readonly row: Extract<ItineraryItem, { kind: 'PLACE' }> }) {
  return (
    <li className="ld-timeline__item ld-timeline__item--place">
      {row.time === null ? null : <RowTime time={row.time} />}
      <MediaImage
        image={row.place.image}
        alt=""
        sizes={STOP_PHOTO_SIZES}
        className="ld-timeline__photo"
      />
      <div className={styles.stop}>
        <h3 className="ld-timeline__name">{row.place.name}</h3>
        {row.place.description === null ? null : (
          <p className="ld-timeline__text">{row.place.description}</p>
        )}
      </div>
    </li>
  );
}

/** USR-TRIP02.11, free text: one line, "12:00 · Lunch", or "Lunch" with no time. */
function TextRow({ row }: { readonly row: Extract<ItineraryItem, { kind: 'TEXT' }> }) {
  return (
    <li className="ld-timeline__item ld-timeline__item--note">
      <p className="ld-timeline__note">
        {row.time === null ? null : (
          <>
            <RowTime time={row.time} />
            {' · '}
          </>
        )}
        {row.text}
      </p>
    </li>
  );
}

/**
 * The itinerary of a tour page (USR-TRIP02.9–.11; AC5): a section named "Itinerary" with an `ol` along a dashed line
 * (`ld-timeline` of routes.css, the rows with a time of trips.css), a row per row of the admin, in its order. There is
 * no mark of a start or an end of its own: the pickup and the return are rows of free text. The photo of a place has an
 * empty alt, as the name stands beside it.
 *
 * The car is the decoration of the stops of a route page: pure CSS drives it down the line as the list scrolls, where
 * the browser can and the device allows motion. Nothing at all for a tour with no row. A server component.
 */
export function TourItinerary({ itinerary, className }: TourItineraryProps) {
  const titleId = useId();
  const text = useTourItinerary(itinerary);

  if (text === null) return null;

  return (
    <section className={className} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {text.title}
      </h2>
      {/* An ol holds only li, so the car lies beside it, in a box of the same height. */}
      <div className={styles.track}>
        <ol className="ld-timeline">
          {text.rows.map((row, index) =>
            // The admin may repeat a row, so its place in the list is the key; the list never reorders.
            row.kind === 'PLACE' ? (
              <PlaceRow key={index} row={row} />
            ) : (
              <TextRow key={index} row={row} />
            ),
          )}
        </ol>
        <span className="ld-timeline__car" aria-hidden="true">
          <CarIcon />
        </span>
      </div>
    </section>
  );
}
