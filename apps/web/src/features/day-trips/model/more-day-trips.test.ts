import { describe, expect, it } from 'vitest';

import { findMoreDayTrips, MORE_DAY_TRIPS_MAX } from '~/features/day-trips/model/more-day-trips';
import { type PlaceName, type TourSummary } from '~/lib/tours/tour-schema';

// Epic PCAR-104. The other day trips at the end of a tour page (USR-TRIP02.26; AC21) come from the list of the same
// language, in the order of the admin: at most 3 other tours that start in the same city.

const HUE: PlaceName = { id: 'p-hue', name: 'Hue' };
const HOI_AN: PlaceName = { id: 'p-ha', name: 'Hoi An' };

/** A visible tour of the list, with what the function reads: its id and its start city. */
function tour(id: string, startPlace: PlaceName): TourSummary {
  return {
    id,
    slug: id,
    name: id,
    startPlace,
    durationMinutes: 480,
    prices: [{ vehicleType: 'seat-4', vnd: 700_000 }],
    coverImage: null,
    alternates: [{ locale: 'en', slug: id }],
  };
}

const THREE_SITES = tour('hue-city-tour-3-sites', HUE);
const FOUR_SITES = tour('hue-city-tour-4-sites', HUE);
const FIVE_SITES = tour('hue-city-tour-5-sites', HUE);
const DMZ = tour('hue-dmz-tour', HUE);
const KHE_SANH = tour('hue-khe-sanh-tour', HUE);
const MY_SON = tour('hoi-an-my-son-tour', HOI_AN);

const idsOf = (tours: readonly TourSummary[]): string[] => tours.map(({ id }) => id);

describe('findMoreDayTrips', () => {
  it('AC21 gives the first three other tours from the same city, in the order of the admin', () => {
    const list = [THREE_SITES, FOUR_SITES, FIVE_SITES, DMZ, KHE_SANH];

    expect(MORE_DAY_TRIPS_MAX).toBe(3);
    expect(idsOf(findMoreDayTrips(list, THREE_SITES))).toEqual([
      'hue-city-tour-4-sites',
      'hue-city-tour-5-sites',
      'hue-dmz-tour',
    ]);
  });

  it('AC21 leaves out the tour of the page wherever it stands in the list', () => {
    const list = [KHE_SANH, DMZ, FOUR_SITES, THREE_SITES, FIVE_SITES];

    expect(idsOf(findMoreDayTrips(list, DMZ))).toEqual([
      'hue-khe-sanh-tour',
      'hue-city-tour-4-sites',
      'hue-city-tour-3-sites',
    ]);
  });

  it('AC21 leaves out the tours from another city', () => {
    expect(idsOf(findMoreDayTrips([MY_SON, THREE_SITES, DMZ], THREE_SITES))).toEqual([
      'hue-dmz-tour',
    ]);
  });

  it('compares tours and cities by their ids, not by their slugs or names', () => {
    const renamed = { ...THREE_SITES, slug: 'hue-city-tour', name: 'Hue City Tour' };
    const homonym = tour('homonym', { id: 'p-other', name: 'Hue' });

    expect(findMoreDayTrips([renamed, homonym], THREE_SITES)).toEqual([]);
  });

  it('AC21 gives nothing when no other tour starts in the city, or while there is no list yet', () => {
    expect(findMoreDayTrips([THREE_SITES, DMZ, MY_SON], MY_SON)).toEqual([]);
    expect(findMoreDayTrips([], THREE_SITES)).toEqual([]);
  });
});
