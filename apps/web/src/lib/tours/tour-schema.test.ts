// @vitest-environment node
import { describe, expect, test } from 'vitest';

import {
  hourlyPackagesResponseSchema,
  isTourSlug,
  tourDetailResponseSchema,
  tourListResponseSchema,
  TOURS_API_PATH,
} from '~/lib/tours/tour-schema';

// Epic PCAR-104. The public day trips of the api as the web reads them (API Contract "Tour công khai" of the plan):
// `GET /api/v1/tours?locale=` and `GET /api/v1/tours/{slug}?locale=`. The response is data from outside the web: the schema checks its shape, and a response
// of another shape counts as an error of the api, so the page keeps its last good list (NFR3).

// A made-up image: 32 lowercase hex digits, as the api stores them.
const COVER_IMAGE_HEX = '0123456789abcdef0123456789abcdef';

const hueCityTour = {
  id: '0193b1e2-7c4a-7000-8000-000000000501',
  slug: 'hue-city-tour-3-diem',
  name: 'Huế City Tour – 3 điểm',
  startPlace: { id: '0193b1e2-7c4a-7000-8000-000000000401', name: 'Huế' },
  durationMinutes: 480,
  prices: [
    { vehicleType: 'seat-4', vnd: 700_000 },
    { vehicleType: 'seat-7', vnd: 800_000 },
  ],
  coverImage: { key: COVER_IMAGE_HEX, width: 2048, height: 1365 },
  alternates: [
    { locale: 'en', slug: 'hue-city-tour-3-sites' },
    { locale: 'vi', slug: 'hue-city-tour-3-diem' },
  ],
};

const listResponse = {
  locale: 'vi',
  vndPerUsd: 26_000,
  localesWithTours: ['en', 'vi'],
  tours: [hueCityTour],
};

describe('tourListResponseSchema', () => {
  test('reads the list of the API Contract as it is', () => {
    expect(tourListResponseSchema.parse(listResponse)).toEqual(listResponse);
  });

  test('reads a list with no exchange rate, no tour and a tour with no cover', () => {
    const empty = { locale: 'ko', vndPerUsd: null, localesWithTours: [], tours: [] };
    const noCover = { ...listResponse, tours: [{ ...hueCityTour, coverImage: null }] };

    expect(tourListResponseSchema.parse(empty)).toEqual(empty);
    expect(tourListResponseSchema.parse(noCover)).toEqual(noCover);
  });

  test('drops the fields the contract does not have', () => {
    const parsed = tourListResponseSchema.parse({
      ...listResponse,
      extra: true,
      tours: [{ ...hueCityTour, version: 3 }],
    });

    expect(parsed).toEqual(listResponse);
  });

  test.each([
    ['a language the web does not have', { locale: 'de' }],
    ['a tour with no price', { tours: [{ ...hueCityTour, prices: [] }] }],
    [
      'a price of an unknown car',
      { tours: [{ ...hueCityTour, prices: [{ vehicleType: 'seat-16', vnd: 1 }] }] },
    ],
    [
      'a price that is not a whole number',
      { tours: [{ ...hueCityTour, prices: [{ vehicleType: 'seat-4', vnd: 1.5 }] }] },
    ],
    ['a slug with a capital letter', { tours: [{ ...hueCityTour, slug: 'Hue-tour' }] }],
    ['a duration of 0 minutes', { tours: [{ ...hueCityTour, durationMinutes: 0 }] }],
    ['a start place with no name', { tours: [{ ...hueCityTour, startPlace: { id: 'x' } }] }],
    [
      'an image key that is not 32 hex digits',
      { tours: [{ ...hueCityTour, coverImage: { key: '../x', width: 10, height: 10 } }] },
    ],
    [
      'an alternate in an unknown language',
      { tours: [{ ...hueCityTour, alternates: [{ locale: 'de', slug: 'hue' }] }] },
    ],
    ['a missing list of languages with tours', { localesWithTours: undefined }],
    ['an exchange rate of 0', { vndPerUsd: 0 }],
  ])('refuses %s', (_case, change) => {
    expect(tourListResponseSchema.safeParse({ ...listResponse, ...change }).success).toBe(false);
  });
});

/** The itinerary of AC5: a place with a photo, free text, and a place with no photo and no time. */
const itinerary = [
  {
    kind: 'PLACE',
    time: '08:00',
    place: {
      id: 'place-imperial-city',
      name: 'Đại Nội',
      description: 'Kinh thành của các vua Nguyễn.',
      image: { key: COVER_IMAGE_HEX, width: 800, height: 600 },
    },
  },
  { kind: 'TEXT', time: '12:00', text: 'Ăn trưa' },
  {
    kind: 'PLACE',
    time: null,
    place: { id: 'place-tu-duc', name: 'Lăng Tự Đức', description: null, image: null },
  },
];

const detailResponse = {
  locale: 'vi',
  vndPerUsd: 26_000,
  tour: {
    ...hueCityTour,
    nameEn: 'Hue City Tour – 3 Sites',
    seoTitle: 'City tour Huế 3 điểm bằng xe riêng',
    seoDescription: 'Tour Huế 1 ngày bằng xe riêng có tài xế.',
    intro: 'Đoạn một.\n\nĐoạn hai.',
    included: ['Xe riêng và tài xế'],
    excluded: [],
    itinerary,
  },
};

describe('tourDetailResponseSchema', () => {
  test('reads the tour of the API Contract as it is, places and free text in their order', () => {
    expect(tourDetailResponseSchema.parse(detailResponse)).toEqual(detailResponse);
  });

  test('reads a tour with no English name, no intro and no itinerary', () => {
    const bare = {
      ...detailResponse,
      vndPerUsd: null,
      tour: { ...detailResponse.tour, nameEn: null, intro: null, included: [], itinerary: [] },
    };

    expect(tourDetailResponseSchema.parse(bare)).toEqual(bare);
  });

  test.each([
    ['a tour with no price', { prices: [] }],
    ['a row of an unknown kind', { itinerary: [{ kind: 'MEAL', time: null, text: 'Lunch' }] }],
    ['a place row with no place', { itinerary: [{ kind: 'PLACE', time: null, text: 'Lunch' }] }],
    ['a free text row with no text', { itinerary: [{ kind: 'TEXT', time: '12:00' }] }],
    ['a time that is not HH:mm', { itinerary: [{ kind: 'TEXT', time: '8:00', text: 'Pickup' }] }],
    ['an hour that is not', { itinerary: [{ kind: 'TEXT', time: '24:00', text: 'Pickup' }] }],
    ['a missing title', { seoTitle: undefined }],
    ['a missing English name', { nameEn: undefined }],
  ])('refuses %s', (_case, change) => {
    const changed = { ...detailResponse, tour: { ...detailResponse.tour, ...change } };

    expect(tourDetailResponseSchema.safeParse(changed).success).toBe(false);
  });
});

// API Contract "Gói thuê theo giờ công khai" (Story PCAR-118): GET /api/v1/hourly-packages.
describe('hourlyPackagesResponseSchema', () => {
  const four = { vehicleType: 'seat-4', vnd: 800_000, extraHourVnd: 150_000, extraKmVnd: 8_000 };
  const fourHours = { id: 'package-4-hours', hours: 4, kmLimit: 50, prices: [four] };
  const response = { vndPerUsd: 26_000, packages: [fourHours] };

  test('reads the packages of the API Contract as they are', () => {
    expect(hourlyPackagesResponseSchema.parse(response)).toEqual(response);
  });

  test('reads a package with no extra prices, no exchange rate, and no package', () => {
    const noExtras = {
      vndPerUsd: null,
      packages: [{ ...fourHours, prices: [{ ...four, extraHourVnd: null, extraKmVnd: null }] }],
    };
    const none = { vndPerUsd: 26_000, packages: [] };

    expect(hourlyPackagesResponseSchema.parse(noExtras)).toEqual(noExtras);
    expect(hourlyPackagesResponseSchema.parse(none)).toEqual(none);
  });

  test.each([
    ['no price', { ...fourHours, prices: [] }],
    ['no hour', { ...fourHours, hours: 0 }],
    ['a part of a kilometre', { ...fourHours, kmLimit: 50.5 }],
    ['an unknown car', { ...fourHours, prices: [{ ...four, vehicleType: 'seat-16' }] }],
    ['an extra price left out', { ...fourHours, prices: [{ vehicleType: 'seat-4', vnd: 1_000 }] }],
  ])('rejects a package with %s', (_case, hourlyPackage) => {
    expect(
      hourlyPackagesResponseSchema.safeParse({ ...response, packages: [hourlyPackage] }).success,
    ).toBe(false);
  });
});

describe('isTourSlug', () => {
  test('takes the slugs of the SEO section of the SPEC', () => {
    expect(isTourSlug('hue-city-tour-3-sites')).toBe(true);
    expect(isTourSlug('da-nang-marble-mountains-tour')).toBe(true);
  });

  test('refuses a slug the api answers 400 to: other characters, or more than 100 of them', () => {
    expect(isTourSlug('hue--tour')).toBe(false);
    expect(isTourSlug('huế-tour')).toBe(false);
    expect(isTourSlug('a'.repeat(101))).toBe(false);
  });
});

test('the path of the public day trips is the one of the API Contract', () => {
  expect(TOURS_API_PATH).toBe('/api/v1/tours');
});
