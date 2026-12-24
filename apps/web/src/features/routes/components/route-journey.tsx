import { CarIcon } from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { RouteSection } from '~/features/routes/components/route-section';
import {
  type RouteStopText,
  useRouteJourney,
} from '~/features/routes/components/use-route-journey';
import { type PlaceRef, type RouteStop } from '~/lib/routes/route-schema';

import styles from './route-journey.module.css';

/**
 * How wide the photo of a stop shows (NFR3). From 1200px, half of the content of 1136px less the indent of 64px and the
 * gap of 48px; from 900px, the same share of the screen; below, the screen less its margins and the indent of 44px.
 */
const STOP_PHOTO_SIZES =
  '(min-width: 1200px) 512px, (min-width: 900px) calc(50vw - 88px), calc(100vw - 76px)';

export interface RouteJourneyProps {
  readonly origin: PlaceRef;
  readonly destination: PlaceRef;
  /** The stops of the route, in the order of the admin. */
  readonly stops: readonly RouteStop[];
}

/** One stop: its number, its name, its short text when it has one, and its photo or the ld-photo placeholder. */
function StopRow({ stop }: { readonly stop: RouteStopText }) {
  return (
    <li className={styles.stop}>
      <div>
        <p className={styles.number}>{stop.number}</p>
        <h3 className={styles.name}>{stop.name}</h3>
        {stop.description === null ? null : <p className={styles.text}>{stop.description}</p>}
      </div>
      <MediaImage image={stop.image} alt="" sizes={STOP_PHOTO_SIZES} className={styles.photo} />
    </li>
  );
}

/**
 * The stops of a route page as a journey (USR-ROUT02.16 of PCAR-140; AC15, AC16): a band from edge to edge with the H2
 * "Stops along the way" and a sentence, then an `ol` along a dashed rail, from the origin, "Start", through each stop,
 * "Stop 1 of 3", to the destination, "Arrive". The photos are lazy, with an empty alt, as the name stands beside them.
 *
 * The car on the rail is decoration, hidden from screen readers. Pure CSS drives it with the scroll and lets each photo
 * rise into view, where the browser has scroll-driven animations and the device allows motion (AC17, AC18). Nothing at
 * all for a route with no stop. A server component.
 */
export function RouteJourney({ origin, destination, stops }: RouteJourneyProps) {
  const text = useRouteJourney(origin, destination, stops);

  if (text === null) return null;

  return (
    <RouteSection id="stops" title={text.title} lead={<p>{text.lead}</p>} band>
      {/* An ol holds only li, so the car lies beside it, in a box of the same height. */}
      <div className={styles.journey}>
        <ol className={styles.list}>
          <li className={styles.start}>
            <p className={styles.place}>
              {text.origin} <span className={styles.mark}>{text.start}</span>
            </p>
          </li>
          {text.stops.map((stop) => (
            <StopRow key={stop.id} stop={stop} />
          ))}
          <li className={styles.end}>
            <p className={styles.place}>
              {text.destination} <span className={styles.mark}>{text.arrive}</span>
            </p>
          </li>
        </ol>
        <span className={styles.car} aria-hidden="true">
          <CarIcon />
        </span>
      </div>
    </RouteSection>
  );
}
