// The day trips of the stub api of the measurement server (AC10, NFR7 of PCAR-104; plan, "Measuring speed and
// smoothness"), in the shapes of the API Contracts "Tour công khai" and "Gói thuê theo giờ công khai":
// - the measured tour, Hue City Tour – 3 Sites, with every block of NFR7: two prices, an intro, what the price includes
//   and excludes, a cover, and an itinerary with places with an image, a place with none, and free text;
// - three more tours from Hue, for the block "More day trips from Hue" of its page (AC21);
// - no hourly package.
// Like the routes, they are in English only, worded as the Development seed words them (PCAR-110), at round prices that
// are not real ones. The cover of the measured tour is a fixture of its own; the others use the fixtures there already.
import measuredPages from './measured-pages.cjs';
import { englishOnly, imageRef, prices, STUB_ROUTE_LOCALE, VND_PER_USD } from './stub-routes.mjs';

const HUE = { id: '01970000-0000-7000-8000-000000000103', name: 'Hue' };

/** The summary of the measured tour, as the list and its page give it. */
const MEASURED_TOUR_SUMMARY = {
  id: '01970000-0000-7000-8000-000000000501',
  slug: measuredPages.MEASURED_TOUR_SLUG,
  name: 'Hue City Tour – 3 Sites',
  startPlace: HUE,
  durationMinutes: 480,
  prices: prices(700_000, 800_000),
  coverImage: imageRef('tour-cover'),
  alternates: englishOnly(measuredPages.MEASURED_TOUR_SLUG),
};

/** The response of `GET /api/v1/tours/hue-city-tour-3-sites?locale=en`. */
export const STUB_TOUR_DETAIL = Object.freeze({
  locale: STUB_ROUTE_LOCALE,
  vndPerUsd: VND_PER_USD,
  tour: {
    ...MEASURED_TOUR_SUMMARY,
    nameEn: MEASURED_TOUR_SUMMARY.name,
    seoTitle: 'Hue City Tour, 3 Sites by Private Car',
    seoDescription:
      'Hue City Tour by private car and driver: Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price per ' +
      'car, 4- or 7-seat. Message us to book your day trip.',
    intro:
      'The shortest of our Hue city tours: three sites at an easy pace, with time to sit down by the river.' +
      '\n\nStart early, as the Imperial City has little shade at noon.',
    included: ['Private car and driver', 'Fuel, tolls and parking fees', 'Bottled water'],
    excluded: ['Entrance tickets', 'Tour guide', 'Meals'],
    itinerary: [
      { kind: 'TEXT', time: '08:00', text: 'Hotel pickup' },
      {
        kind: 'PLACE',
        time: '08:30',
        place: {
          id: '01970000-0000-7000-8000-000000000401',
          name: 'Imperial City',
          description:
            'The walled palace of the Nguyen emperors, with its gates, courtyards and royal temples.',
          image: imageRef('stop-marble-mountains'),
        },
      },
      {
        kind: 'PLACE',
        time: '10:30',
        place: {
          id: '01970000-0000-7000-8000-000000000402',
          name: 'Thien Mu Pagoda',
          description: 'A seven-storey tower on a hill above the Perfume River.',
          image: imageRef('stop-my-khe-beach'),
        },
      },
      { kind: 'TEXT', time: '12:00', text: 'Lunch' },
      {
        kind: 'PLACE',
        time: null,
        place: {
          id: '01970000-0000-7000-8000-000000000403',
          name: 'Khai Dinh Tomb',
          description: 'A hillside tomb where glass and porcelain mosaics cover the walls.',
          image: null,
        },
      },
      { kind: 'TEXT', time: '16:00', text: 'Return to your hotel' },
    ],
  },
});

/** The response of `GET /api/v1/tours?locale=en`: the measured tour, then three more from the same city. */
export const STUB_TOUR_LIST = Object.freeze({
  locale: STUB_ROUTE_LOCALE,
  vndPerUsd: VND_PER_USD,
  localesWithTours: [STUB_ROUTE_LOCALE],
  tours: [
    MEASURED_TOUR_SUMMARY,
    {
      id: '01970000-0000-7000-8000-000000000502',
      slug: 'hue-city-tour-4-sites',
      name: 'Hue City Tour – 4 Sites',
      startPlace: HUE,
      durationMinutes: 540,
      prices: prices(800_000, 900_000),
      coverImage: imageRef('stop-marble-mountains'),
      alternates: englishOnly('hue-city-tour-4-sites'),
    },
    {
      id: '01970000-0000-7000-8000-000000000503',
      slug: 'hue-city-tour-5-sites',
      name: 'Hue City Tour – 5 Sites',
      startPlace: HUE,
      durationMinutes: 600,
      prices: prices(900_000, 1_000_000),
      coverImage: imageRef('stop-my-khe-beach'),
      alternates: englishOnly('hue-city-tour-5-sites'),
    },
    {
      id: '01970000-0000-7000-8000-000000000504',
      slug: 'hue-dmz-tour',
      name: 'DMZ Tour from Hue',
      startPlace: HUE,
      durationMinutes: 600,
      prices: prices(1_500_000, 1_700_000),
      coverImage: imageRef('route-cover'),
      alternates: englishOnly('hue-dmz-tour'),
    },
  ],
});

/** The list of a language with no published tour, as the api answers it: no tour, and where tours are. */
export function emptyTourList(locale) {
  return { ...STUB_TOUR_LIST, locale, tours: [] };
}

/** The response of `GET /api/v1/hourly-packages` while the admin has no package. */
export const STUB_HOURLY_PACKAGES = Object.freeze({ vndPerUsd: VND_PER_USD, packages: [] });
