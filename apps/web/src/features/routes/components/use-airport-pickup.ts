import { useTranslations } from 'next-intl';

import { type AirportPickup, type PlaceRef } from '~/lib/routes/route-schema';

/** The three parts of the airport pickup, in the order of the steps (AC23). */
export const PICKUP_STEPS = ['whereDriverWaits', 'howLongWeWait', 'ifFlightIsLate'] as const;
export type PickupStep = (typeof PICKUP_STEPS)[number];

/** One step of the airport pickup. */
export interface AirportPickupStepText {
  readonly key: PickupStep;
  /** "Step 1" to "Step 3". */
  readonly label: string;
  /** The H3, a string of the interface: "Where your driver waits", "How long we wait", "If your flight is late". */
  readonly title: string;
  /** The text of the admin for this step, in the language of the page. */
  readonly text: string;
}

/** The text of the airport pickup of a route page, in the language of the page. */
export interface AirportPickupText {
  /** The H2, "Pickup at {airport}", with the name of the airport in the language of the page. */
  readonly title: string;
  readonly steps: readonly AirportPickupStepText[];
}

/**
 * The text of the airport pickup of a route page (USR-ROUT02.15; AC23), or `null` when the page has no such section:
 * the origin is not an airport, or the airport has no pickup text in the language of the page. The api gives the text
 * only for an airport with its three parts in that language; the web checks the origin too, so a route from a place
 * that is no longer an airport never shows it.
 */
export function useAirportPickup(
  origin: PlaceRef,
  pickup: AirportPickup | null,
): AirportPickupText | null {
  const t = useTranslations('RouteDetails');
  if (!origin.isAirport || pickup === null) return null;

  return {
    title: t('pickupTitle', { airport: origin.name }),
    steps: PICKUP_STEPS.map((key, index) => ({
      key,
      label: t('pickupStep', { step: index + 1 }),
      title: t(`pickup.${key}`),
      text: pickup[key],
    })),
  };
}
