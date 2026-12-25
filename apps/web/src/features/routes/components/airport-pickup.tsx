import { RouteSection } from '~/features/routes/components/route-section';
import { useAirportPickup } from '~/features/routes/components/use-airport-pickup';
import { type AirportPickup as AirportPickupModel, type PlaceRef } from '~/lib/routes/route-schema';

export interface AirportPickupProps {
  /** The origin of the route: the section is there only when it is an airport. */
  readonly origin: PlaceRef;
  /** The pickup text of the airport in the language of the page, or `null` when it has none. */
  readonly pickup: AirportPickupModel | null;
}

/**
 * The airport pickup of a route page (USR-ROUT02.15 of PCAR-140; AC14): when the origin is an airport with its pickup
 * text in the language of the page, the section `airport`, named "Pickup at {airport}", with an `ol` of three steps
 * (`ld-step` of routes.css): its number in a circle, hidden from screen readers as the list tells the order, the title of
 * the step and the text the admin wrote for that airport. The text is plain, never parsed as HTML (NFR11 of PCAR-52).
 * Nothing at all for any other route. A server component: all of it is in the HTML of the server.
 */
export function AirportPickup({ origin, pickup }: AirportPickupProps) {
  const text = useAirportPickup(origin, pickup);

  if (text === null) return null;

  return (
    <RouteSection id="airport" title={text.title}>
      <ol className="ld-steps">
        {text.steps.map((step, index) => (
          <li key={step.key} className="ld-step">
            <span className="ld-step__num" aria-hidden="true">
              {index + 1}
            </span>
            <h3 className="ld-step__title">{step.title}</h3>
            <p className="ld-step__text">{step.text}</p>
          </li>
        ))}
      </ol>
    </RouteSection>
  );
}
