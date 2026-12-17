import { describe, expect, it } from 'vitest';

import { findMoreRoutes, findReturnTrip, MORE_ROUTES_MAX } from '~/lib/routes/route-links';
import { type PlaceRef, type RouteSummary } from '~/lib/routes/route-schema';

// Epic PCAR-52. The end of a route page (USR-ROUT02.17, .18; AC20) comes from the list of the same language, in the
// order of the admin: the route of the way back, when it shows in that language, and at most 3 other routes from the
// same origin.

const DA_NANG: PlaceRef = { id: 'p-dn', name: 'Da Nang', nameEn: 'Da Nang', isAirport: false };
const HOI_AN: PlaceRef = { id: 'p-ha', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false };
const HUE: PlaceRef = { id: 'p-hue', name: 'Hue', nameEn: 'Hue', isAirport: false };
const AIRPORT: PlaceRef = {
  id: 'p-dad',
  name: 'Da Nang Airport',
  nameEn: 'Da Nang Airport',
  isAirport: true,
};
const MY_SON: PlaceRef = { id: 'p-ms', name: 'My Son', nameEn: 'My Son', isAirport: false };
const BA_NA: PlaceRef = {
  id: 'p-bn',
  name: 'Ba Na Hills',
  nameEn: 'Ba Na Hills',
  isAirport: false,
};

/** A visible route of the list, with what these functions read: its id, its origin and its destination. */
function route(id: string, origin: PlaceRef, destination: PlaceRef): RouteSummary {
  return {
    id,
    slug: id,
    name: `${origin.name} to ${destination.name} private car`,
    origin,
    destination,
    distanceKm: 30,
    durationMinutes: 60,
    prices: [{ vehicleType: 'seat-4', vnd: 500_000 }],
    coverImage: null,
    alternates: [{ locale: 'en', slug: id }],
  };
}

const DA_NANG_TO_HOI_AN = route('da-nang-to-hoi-an', DA_NANG, HOI_AN);
const HOI_AN_TO_DA_NANG = route('hoi-an-to-da-nang', HOI_AN, DA_NANG);
const DA_NANG_TO_HUE = route('da-nang-to-hue', DA_NANG, HUE);
const AIRPORT_TO_HOI_AN = route('da-nang-airport-to-hoi-an', AIRPORT, HOI_AN);
const AIRPORT_TO_DA_NANG = route('da-nang-airport-to-da-nang', AIRPORT, DA_NANG);
const DA_NANG_TO_MY_SON = route('da-nang-to-my-son', DA_NANG, MY_SON);
const DA_NANG_TO_BA_NA = route('da-nang-to-ba-na', DA_NANG, BA_NA);

describe('findReturnTrip', () => {
  it('AC20 is the visible route from the destination back to the origin', () => {
    const list = [DA_NANG_TO_HOI_AN, AIRPORT_TO_HOI_AN, HOI_AN_TO_DA_NANG, DA_NANG_TO_HUE];

    expect(findReturnTrip(list, DA_NANG_TO_HOI_AN)).toBe(HOI_AN_TO_DA_NANG);
  });

  it('AC20 is null when the way back does not show in the language of the page', () => {
    const list = [DA_NANG_TO_HOI_AN, DA_NANG_TO_HUE];

    expect(findReturnTrip(list, DA_NANG_TO_HOI_AN)).toBeNull();
  });

  it('is not a route from the destination to another place, nor one to the origin from elsewhere', () => {
    const list = [AIRPORT_TO_HOI_AN, route('hoi-an-to-hue', HOI_AN, HUE), AIRPORT_TO_DA_NANG];

    expect(findReturnTrip(list, AIRPORT_TO_HOI_AN)).toBeNull();
  });

  it('is null with no list, as when the web has never read one', () => {
    expect(findReturnTrip([], DA_NANG_TO_HOI_AN)).toBeNull();
  });
});

describe('findMoreRoutes', () => {
  it('AC20 are the other visible routes from the same origin, in the order of the admin', () => {
    const list = [DA_NANG_TO_HOI_AN, AIRPORT_TO_HOI_AN, DA_NANG_TO_HUE, HOI_AN_TO_DA_NANG];

    expect(findMoreRoutes(list, DA_NANG_TO_HOI_AN)).toEqual([DA_NANG_TO_HUE]);
  });

  it('AC20 never holds the route of the page, found by its id, as the slug of the URL may be an old one', () => {
    const list = [AIRPORT_TO_HOI_AN, AIRPORT_TO_DA_NANG];

    expect(findMoreRoutes(list, { ...AIRPORT_TO_HOI_AN, slug: 'old-slug' })).toEqual([
      AIRPORT_TO_DA_NANG,
    ]);
  });

  it(`AC20 keeps the first ${MORE_ROUTES_MAX} of them`, () => {
    const list = [
      DA_NANG_TO_HUE,
      DA_NANG_TO_HOI_AN,
      DA_NANG_TO_MY_SON,
      DA_NANG_TO_BA_NA,
      route('da-nang-to-hue-2', DA_NANG, HUE),
    ];

    expect(MORE_ROUTES_MAX).toBe(3);
    expect(findMoreRoutes(list, DA_NANG_TO_HOI_AN)).toEqual([
      DA_NANG_TO_HUE,
      DA_NANG_TO_MY_SON,
      DA_NANG_TO_BA_NA,
    ]);
  });

  it('is empty when no other route starts at the origin', () => {
    const list = [route('hue-to-hoi-an', HUE, HOI_AN), DA_NANG_TO_HOI_AN];

    expect(findMoreRoutes(list, route('hue-to-hoi-an', HUE, HOI_AN))).toEqual([]);
  });
});
