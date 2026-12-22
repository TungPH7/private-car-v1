import { useTranslations } from 'next-intl';

import { type ItineraryItem } from '~/lib/tours/tour-schema';

/** The text of the itinerary of a tour page, in the language of the page. */
export interface TourItineraryText {
  /** The H2, "Itinerary". */
  readonly title: string;
  /** The rows, in the order of the admin. */
  readonly rows: readonly ItineraryItem[];
}

/**
 * The text of the itinerary of a tour page (USR-TRIP02.9–.11; AC5), or `null` when the tour has no row, and the page
 * then has no such section. A description of blank space is an empty one, so the place shows its name only.
 */
export function useTourItinerary(itinerary: readonly ItineraryItem[]): TourItineraryText | null {
  const t = useTranslations('DayTrip');
  if (itinerary.length === 0) return null;

  return {
    title: t('itineraryTitle'),
    rows: itinerary.map((row) =>
      row.kind === 'PLACE' && !row.place.description?.trim()
        ? { ...row, place: { ...row.place, description: null } }
        : row,
    ),
  };
}
