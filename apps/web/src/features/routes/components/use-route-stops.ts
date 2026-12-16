import { useTranslations } from 'next-intl';

import { type ImageRef, type PlaceRef, type RouteStop } from '~/lib/routes/route-schema';

/** One stop along the way. */
export interface RouteStopText {
  readonly id: string;
  readonly name: string;
  /** The short text of the place in the language of the page, or `null` when it is empty: the stop shows its name only. */
  readonly description: string | null;
  /** The photo of the place, or `null`: the stop shows the ld-photo placeholder. */
  readonly image: ImageRef | null;
}

/** The text of the stops of a route page, in the language of the page. */
export interface RouteStopsText {
  /** The H2, "Stops along the way". */
  readonly title: string;
  /** The name of the origin, the first mark of the line. */
  readonly origin: string;
  /** The stops, in the order of the admin. */
  readonly stops: readonly RouteStopText[];
  /** The name of the destination, the last mark of the line. */
  readonly destination: string;
}

/**
 * The text of the stops of a route page (USR-ROUT02.16; AC19), or `null` when the route has no stop, and the page then
 * has no such section: the origin, the stops in the order of the admin, and the destination. A text of blank space is
 * an empty text, so the stop shows its name only.
 */
export function useRouteStops(
  origin: PlaceRef,
  destination: PlaceRef,
  stops: readonly RouteStop[],
): RouteStopsText | null {
  const t = useTranslations('RouteDetails');
  if (stops.length === 0) return null;

  return {
    title: t('stopsTitle'),
    origin: origin.name,
    stops: stops.map((stop) => ({
      id: stop.id,
      name: stop.name,
      description: stop.description?.trim() ? stop.description : null,
      image: stop.image,
    })),
    destination: destination.name,
  };
}
