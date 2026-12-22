import { useId } from 'react';

import { CarIcon } from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { useRouteStops } from '~/features/routes/components/use-route-stops';
import { type PlaceRef, type RouteStop } from '~/lib/routes/route-schema';

import styles from './route-stops.module.css';

/** The photo of a stop is a square of 96px from 600px and 72px below (`--stop-photo`, `--stop-photo-sm`). */
export const STOP_PHOTO_SIZES = '(min-width: 600px) 96px, 72px';

export interface RouteStopsProps {
  readonly origin: PlaceRef;
  readonly destination: PlaceRef;
  /** The stops of the route, in the order of the admin. */
  readonly stops: readonly RouteStop[];
  /** The class of the section, from the page, which sets the space above it. */
  readonly className?: string | undefined;
}

/**
 * The stops of a route page (USR-ROUT02.16; AC19, AC31): a section named "Stops along the way" with an `ol` along a
 * dashed line (`ld-timeline` of routes.css), from the name of the origin, through each stop, to the name of the
 * destination. Each stop has a small lazy photo of its place, or the ld-photo placeholder, its name as an H3 and its
 * short text, or its name only when the text is empty. The photo has an empty alt, as the name stands beside it.
 *
 * The car at the start of the line is decoration, hidden from screen readers: pure CSS drives it down the line as the
 * list scrolls, by `transform` only, where the browser has scroll-driven animations and the device allows motion; it
 * stays at the start anywhere else (NFR6, NFR23). Nothing at all for a route with no stop. A server component.
 */
export function RouteStops({ origin, destination, stops, className }: RouteStopsProps) {
  const titleId = useId();
  const text = useRouteStops(origin, destination, stops);

  if (text === null) return null;

  return (
    <section className={className} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {text.title}
      </h2>
      {/* An ol holds only li, so the car lies beside it, in a box of the same height. */}
      <div className={styles.track}>
        <ol className="ld-timeline">
          <li className="ld-timeline__item ld-timeline__item--end">
            <p className="ld-timeline__place">{text.origin}</p>
          </li>
          {text.stops.map((stop) => (
            <li key={stop.id} className="ld-timeline__item">
              <MediaImage
                image={stop.image}
                alt=""
                sizes={STOP_PHOTO_SIZES}
                className="ld-timeline__photo"
              />
              <div className={styles.stop}>
                <h3 className="ld-timeline__name">{stop.name}</h3>
                {stop.description === null ? null : (
                  <p className="ld-timeline__text">{stop.description}</p>
                )}
              </div>
            </li>
          ))}
          <li className="ld-timeline__item ld-timeline__item--end">
            <p className="ld-timeline__place">{text.destination}</p>
          </li>
        </ol>
        <span className="ld-timeline__car" aria-hidden="true">
          <CarIcon />
        </span>
      </div>
    </section>
  );
}
