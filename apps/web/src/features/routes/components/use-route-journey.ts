import { useTranslations } from 'next-intl';

import { type ImageRef, type PlaceRef, type RouteStop } from '~/lib/routes/route-schema';

/** One stop along the way. */
export interface RouteStopText {
  readonly id: string;
  /** "Stop 1 of 3". */
  readonly number: string;
  readonly name: string;
  /** The short text of the place in the language of the page, or `null` when it is empty: the stop shows its name only. */
  readonly description: string | null;
  /** The photo of the place, or `null`: the stop shows the ld-photo placeholder. */
  readonly image: ImageRef | null;
}

/** The text of the stops of a route page, in the language of the page. */
export interface RouteJourneyText {
  /** The H2, "Stops along the way". */
  readonly title: string;
  /** The sentence under it, "In the order you pass them, from Hue to Hoi An." */
  readonly lead: string;
  /** The name of the origin, the first mark of the journey, and its label, "Start". */
  readonly origin: string;
  readonly start: string;
  /** The stops, in the order of the admin. */
  readonly stops: readonly RouteStopText[];
  /** The name of the destination, the last mark of the journey, and its label, "Arrive". */
  readonly destination: string;
  readonly arrive: string;
}

/**
 * The text of the stops of a route page (USR-ROUT02.16 of PCAR-140; AC15, AC16), or `null` when the route has no stop,
 * and the page then has no such section: the origin, the stops in the order of the admin, and the destination. A text of
 * blank space is an empty text, so the stop shows its number and its name only.
 */
export function useRouteJourney(
  origin: PlaceRef,
  destination: PlaceRef,
  stops: readonly RouteStop[],
): RouteJourneyText | null {
  const t = useTranslations('RouteDetails');
  if (stops.length === 0) return null;

  return {
    title: t('stopsTitle'),
    lead: t('stopsLead', { from: origin.name, to: destination.name }),
    origin: origin.name,
    start: t('stopsStart'),
    stops: stops.map((stop, index) => ({
      id: stop.id,
      number: t('stopNumber', { n: index + 1, total: stops.length }),
      name: stop.name,
      description: stop.description?.trim() ? stop.description : null,
      image: stop.image,
    })),
    destination: destination.name,
    arrive: t('stopsArrive'),
  };
}
