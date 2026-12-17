import { type ComponentType, type SVGProps, useId } from 'react';

import { ClockIcon, PinIcon, PlaneIcon } from '~/components/icon';
import { type PickupStep, useAirportPickup } from '~/features/routes/components/use-airport-pickup';
import { type AirportPickup as AirportPickupModel, type PlaceRef } from '~/lib/routes/route-schema';

import styles from './airport-pickup.module.css';

/** The icon in the circle of each step: where (a pin), how long (a clock), and the flight (a plane). */
const STEP_ICONS: Record<PickupStep, ComponentType<SVGProps<SVGSVGElement>>> = {
  whereDriverWaits: PinIcon,
  howLongWeWait: ClockIcon,
  ifFlightIsLate: PlaneIcon,
};

export interface AirportPickupProps {
  /** The origin of the route: the section is there only when it is an airport. */
  readonly origin: PlaceRef;
  /** The pickup text of the airport in the language of the page, or `null` when it has none. */
  readonly pickup: AirportPickupModel | null;
  /** The class of the section, from the page, which sets the space above it. */
  readonly className?: string | undefined;
}

/**
 * The airport pickup of a route page (USR-ROUT02.15; AC23, AC31): when the origin is an airport with its pickup text in
 * the language of the page, a section named "Pickup at {airport}" with an `ol` of three steps (`ld-steps` of
 * routes.css): a circle with its icon, hidden from screen readers, "Step n", the title of the step and the text the
 * admin wrote for that airport. The text is plain, never parsed as HTML (NFR11). Nothing at all for any other route.
 * A server component: all of it is in the HTML of the server.
 */
export function AirportPickup({ origin, pickup, className }: AirportPickupProps) {
  const titleId = useId();
  const text = useAirportPickup(origin, pickup);

  if (text === null) return null;

  return (
    <section className={className} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {text.title}
      </h2>
      <ol className="ld-steps">
        {text.steps.map((step) => {
          const Icon = STEP_ICONS[step.key];
          return (
            <li key={step.key} className="ld-steps__item">
              <span className="ld-steps__icon" aria-hidden="true">
                <Icon />
              </span>
              <p className="ld-steps__label">{step.label}</p>
              <h3 className="ld-steps__title">{step.title}</h3>
              <p className="ld-steps__text">{step.text}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
