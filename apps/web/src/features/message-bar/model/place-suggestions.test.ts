import { describe, expect, it } from 'vitest';

import { placeSuggestions } from '~/features/message-bar/model/place-suggestions';
import { type PlaceRef, type RouteSummary } from '~/lib/routes/route-schema';

// The suggestions of the fields From and To (USR-HOME01.23, AC4 of PCAR-52): the places that are the origin or the
// destination of a visible route of the language, in the language of the page.

const place = (id: string, name: string, isAirport = false): PlaceRef => ({
  id,
  name,
  nameEn: name,
  isAirport,
});

const route = (origin: PlaceRef, destination: PlaceRef): RouteSummary => ({
  id: `${origin.id}-${destination.id}`,
  slug: `${origin.id}-to-${destination.id}`,
  name: `${origin.name} → ${destination.name}`,
  origin,
  destination,
  distanceKm: 30,
  durationMinutes: 45,
  prices: [{ vehicleType: 'seat-4', vnd: 400_000 }],
  coverImage: null,
  alternates: [],
});

const DA_NANG = place('dn', 'Da Nang');
const HOI_AN = place('ha', 'Hoi An');
const HUE = place('hue', 'Hue');
const AIRPORT = place('dad', 'Da Nang Airport', true);

describe('placeSuggestions', () => {
  it('names each origin and destination once, in the order of the routes', () => {
    expect(
      placeSuggestions([
        route(DA_NANG, HOI_AN),
        route(AIRPORT, HOI_AN),
        route(HUE, HOI_AN),
        route(HOI_AN, DA_NANG),
      ]),
    ).toEqual(['Da Nang', 'Hoi An', 'Da Nang Airport', 'Hue']);
  });

  it('gives no suggestion when the language has no visible route', () => {
    expect(placeSuggestions([])).toEqual([]);
  });

  it('keeps two places of the same name once, as the list shows names only', () => {
    expect(placeSuggestions([route(DA_NANG, HOI_AN), route(place('dn2', 'Da Nang'), HUE)])).toEqual(
      ['Da Nang', 'Hoi An', 'Hue'],
    );
  });
});
