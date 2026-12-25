import { describe, expect, it } from 'vitest';

import { routeContents, type RouteContentsSource } from '~/features/routes/model/route-contents';
import { type RouteSummary } from '~/lib/routes/route-schema';

// Epic PCAR-140, Story PCAR-149. The rows of the list of sections beside the introduction of a route page (USR-ROUT02.22;
// AC9, AC10): the ids of the sections the page has, in the order of the page. That each id is on the page is
// e2e/route-contents.spec.ts.

const HUE = { id: 'p-hue', name: 'Hue', nameEn: 'Hue', isAirport: false };
const AIRPORT = {
  id: 'p-dad',
  name: 'Da Nang Airport',
  nameEn: 'Da Nang Airport',
  isAirport: true,
};
const PICKUP = {
  whereDriverWaits: 'At the arrivals exit.',
  howLongWeWait: 'Up to 60 minutes.',
  ifFlightIsLate: 'We follow your flight.',
};

/** A route with every block. */
const FULL: RouteContentsSource = {
  origin: AIRPORT,
  included: ['Fuel and driver'],
  excluded: ['Meals'],
  stops: [{ id: 'lang-co', name: 'Lang Co', description: null, image: null }],
  airportPickup: PICKUP,
};
/** A route with its prices only. */
const PRICES_ONLY: RouteContentsSource = {
  origin: HUE,
  included: [],
  excluded: [],
  stops: [],
  airportPickup: null,
};
const OTHER_ROUTE: RouteSummary = {
  id: 'r-other',
  slug: 'hue-to-lang-co',
  name: 'Hue to Lang Co private car',
  origin: HUE,
  destination: { id: 'p-lang-co', name: 'Lang Co', nameEn: 'Lang Co', isAirport: false },
  distanceKm: 65,
  durationMinutes: 90,
  prices: [{ vehicleType: 'seat-4', vnd: 900_000 }],
  coverImage: null,
  alternates: [{ locale: 'en', slug: 'hue-to-lang-co' }],
};

describe('routeContents', () => {
  it('AC9 has the five sections of a route with every block, in the order of the page', () => {
    expect(routeContents(FULL, [OTHER_ROUTE])).toEqual([
      'prices',
      'included',
      'airport',
      'stops',
      'more',
    ]);
  });

  it('AC10 leaves out the stops and the airport pickup of a route with neither', () => {
    expect(
      routeContents({ ...FULL, origin: HUE, airportPickup: null, stops: [] }, [OTHER_ROUTE]),
    ).toEqual(['prices', 'included', 'more']);
  });

  it('has the prices alone when the route has nothing else', () => {
    expect(routeContents(PRICES_ONLY, [])).toEqual(['prices']);
  });

  it.each([
    ['what the price includes', { included: ['Fuel and driver'] }],
    ['what it does not include', { excluded: ['Meals'] }],
  ])('has the section of the two lists with only %s', (_case, lists) => {
    expect(routeContents({ ...PRICES_ONLY, ...lists }, [])).toEqual(['prices', 'included']);
  });

  it.each([
    ['an airport with no pickup text in the language', { origin: AIRPORT }],
    ['a place that is no longer an airport', { airportPickup: PICKUP }],
  ])('has no airport pickup from %s', (_case, start) => {
    expect(routeContents({ ...PRICES_ONLY, ...start }, [])).toEqual(['prices']);
  });
});
