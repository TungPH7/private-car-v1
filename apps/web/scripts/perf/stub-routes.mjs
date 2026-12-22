// The routes and images of the stub api of the measurement server (AC32, NFR8 of PCAR-52; plan, "Measuring speed and
// smoothness"), in the shapes of the API Contract "Tuyến công khai" and "Ảnh":
// - the measured route, Da Nang Airport → Hoi An, with every block of NFR8: two prices, what the price includes and
//   excludes, the airport pickup, an intro, a cover and two stops with an image and a description;
// - two more routes from the same airport, for the list of routes and the suggestions of the message bar.
// The text is in English, the one language the stub has the routes in, as the Development seed words it (PCAR-61); the
// prices are round numbers, not real ones. The images are the fixtures of make-fixture-images.mjs, under keys of 32
// lowercase hex digits that belong to no real image.
import { readFileSync } from 'node:fs';

import { fixturePath, FIXTURE_HEIGHT, FIXTURE_WIDTH } from './make-fixture-images.mjs';
import measuredPages from './measured-pages.cjs';

/** The one language of the routes of the stub, and of its day trips (stub-tours.mjs). */
export const STUB_ROUTE_LOCALE = 'en';

/** The exchange rate, the example of AC24. */
export const VND_PER_USD = 26_000;

/** The key of each image the stub serves, by the name of its fixture. */
const IMAGE_KEYS = Object.freeze({
  'route-cover': 'cafe0000000000000000000000000001',
  'stop-marble-mountains': 'cafe0000000000000000000000000002',
  'stop-my-khe-beach': 'cafe0000000000000000000000000003',
  'tour-cover': 'cafe0000000000000000000000000004',
});

/** The image of a fixture, as the api names an image. */
export const imageRef = (name) => ({
  key: IMAGE_KEYS[name],
  width: FIXTURE_WIDTH,
  height: FIXTURE_HEIGHT,
});

const DA_NANG_AIRPORT = {
  id: '01970000-0000-7000-8000-000000000104',
  name: 'Da Nang Airport',
  nameEn: 'Da Nang Airport',
  isAirport: true,
};

const place = (id, name) => ({ id, name, nameEn: name, isAirport: false });

/** The prices of both cars. */
export const prices = (seat4, seat7) => [
  { vehicleType: 'seat-4', vnd: seat4 },
  { vehicleType: 'seat-7', vnd: seat7 },
];

/** The published translations of a page in English only. */
export const englishOnly = (slug) => [{ locale: STUB_ROUTE_LOCALE, slug }];

/** The summary of the measured route, as the list and its page give it. */
const MEASURED_ROUTE_SUMMARY = {
  id: '01970000-0000-7000-8000-000000000204',
  slug: measuredPages.MEASURED_ROUTE_SLUG,
  name: 'Da Nang Airport to Hoi An private transfer',
  origin: DA_NANG_AIRPORT,
  destination: place('01970000-0000-7000-8000-000000000102', 'Hoi An'),
  distanceKm: 35,
  durationMinutes: 50,
  prices: prices(500_000, 600_000),
  coverImage: imageRef('route-cover'),
  alternates: englishOnly(measuredPages.MEASURED_ROUTE_SLUG),
};

/** The response of `GET /api/v1/routes/da-nang-airport-to-hoi-an?locale=en`. */
export const STUB_ROUTE_DETAIL = Object.freeze({
  locale: STUB_ROUTE_LOCALE,
  vndPerUsd: VND_PER_USD,
  route: {
    ...MEASURED_ROUTE_SUMMARY,
    seoTitle: 'Da Nang Airport to Hoi An Private Transfer',
    seoDescription:
      'Da Nang Airport to Hoi An private transfer, with pickup after you land. Fixed price per car, 4- or 7-seat, ' +
      'local driver. Message us to book your ride today.',
    intro:
      'Your driver meets you at the arrivals exit and takes the coast road south to Hoi An, straight to your hotel.' +
      '\n\nOn the way you can stop at the Marble Mountains and at My Khe Beach: tell us when you book.',
    included: ['Fuel and driver', 'Tolls and parking fees', 'Bottled water'],
    excluded: ['Entrance tickets', 'Meals'],
    stops: [
      {
        id: '01970000-0000-7000-8000-000000000107',
        name: 'Marble Mountains',
        description:
          'Five limestone hills with caves and pagodas, a short climb with wide views over the coast.',
        image: imageRef('stop-marble-mountains'),
      },
      {
        id: '01970000-0000-7000-8000-000000000108',
        name: 'My Khe Beach',
        description:
          'A long sandy beach on the way into the city, a good place to stretch your legs.',
        image: imageRef('stop-my-khe-beach'),
      },
    ],
    airportPickup: {
      whereDriverWaits:
        'Your driver waits at the arrivals exit of the terminal, holding a sign with your name.',
      howLongWeWait: 'We wait free of charge for up to 60 minutes after your flight lands.',
      ifFlightIsLate:
        'We follow your flight number, so if your flight is late we wait for it at no extra cost.',
    },
  },
});

/** The response of `GET /api/v1/routes?locale=en`: the measured route, then two more from the same airport. */
export const STUB_ROUTE_LIST = Object.freeze({
  locale: STUB_ROUTE_LOCALE,
  vndPerUsd: VND_PER_USD,
  localesWithRoutes: [STUB_ROUTE_LOCALE],
  routes: [
    MEASURED_ROUTE_SUMMARY,
    {
      id: '01970000-0000-7000-8000-000000000205',
      slug: 'da-nang-airport-to-da-nang',
      name: 'Da Nang airport transfer',
      origin: DA_NANG_AIRPORT,
      destination: place('01970000-0000-7000-8000-000000000101', 'Da Nang'),
      distanceKm: 5,
      durationMinutes: 20,
      prices: prices(300_000, 400_000),
      coverImage: imageRef('stop-my-khe-beach'),
      alternates: englishOnly('da-nang-airport-to-da-nang'),
    },
    {
      id: '01970000-0000-7000-8000-000000000209',
      slug: 'da-nang-airport-to-hue',
      name: 'Da Nang Airport to Hue private car',
      origin: DA_NANG_AIRPORT,
      destination: place('01970000-0000-7000-8000-000000000103', 'Hue'),
      distanceKm: 105,
      durationMinutes: 150,
      prices: prices(1_200_000, 1_500_000),
      coverImage: imageRef('stop-marble-mountains'),
      alternates: englishOnly('da-nang-airport-to-hue'),
    },
  ],
});

/** The list of a language with no published route, as the api answers it: no route, and where routes are. */
export function emptyRouteList(locale) {
  return { ...STUB_ROUTE_LIST, locale, routes: [] };
}

const imageNameByKey = new Map(Object.entries(IMAGE_KEYS).map(([name, key]) => [key, name]));
const imageBytes = new Map();

/** The bytes of the image of `key`, read from its fixture once, or undefined for a key the stub does not have. */
export function stubImage(key) {
  const name = imageNameByKey.get(key);
  if (name === undefined) return undefined;
  if (!imageBytes.has(name)) imageBytes.set(name, readFileSync(fixturePath(name)));
  return imageBytes.get(name);
}
