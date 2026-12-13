// @vitest-environment node
import { describe, expect, test } from 'vitest';

import {
  isRouteSlug,
  ROUTE_SLUG_MAX_LENGTH,
  routeDetailResponseSchema,
  routeListResponseSchema,
} from '~/lib/routes/route-schema';

// The public routes of the api as the web reads them (API Contract "Tuyến công khai" of the plan of PCAR-52). The
// response is data from outside the web: the schemas check its shape, and a response of another shape counts as an
// error of the api, so the page keeps its last good data (NFR3).

// Made-up images: 32 lowercase hex digits, as the api stores them.
const COVER_IMAGE_HEX = '0123456789abcdef0123456789abcdef';
const STOP_IMAGE_HEX = 'fedcba9876543210fedcba9876543210';

const hue = { id: 'place-hue', name: 'Huế', nameEn: 'Hue', isAirport: false };
const hoiAn = { id: 'place-hoi-an', name: 'Hội An', nameEn: 'Hoi An', isAirport: false };

const summary = {
  id: '0193b1e2-7c4a-7000-8000-000000000001',
  slug: 'hue-di-hoi-an',
  name: 'Huế → Hội An',
  origin: hue,
  destination: hoiAn,
  distanceKm: 120,
  durationMinutes: 180,
  prices: [
    { vehicleType: 'seat-4', vnd: 1_200_000 },
    { vehicleType: 'seat-7', vnd: 1_500_000 },
  ],
  coverImage: { key: COVER_IMAGE_HEX, width: 2048, height: 1365 },
  alternates: [
    { locale: 'en', slug: 'hue-to-hoi-an' },
    { locale: 'vi', slug: 'hue-di-hoi-an' },
  ],
};

const listResponse = {
  locale: 'vi',
  vndPerUsd: 26_000,
  localesWithRoutes: ['en', 'vi'],
  routes: [summary],
};

const detailResponse = {
  locale: 'vi',
  vndPerUsd: null,
  route: {
    ...summary,
    seoTitle: 'Xe riêng Huế đi Hội An',
    seoDescription: 'Giá cố định theo xe.',
    intro: 'Đoạn một.\n\nĐoạn hai.',
    included: ['Phí cầu đường'],
    excluded: [],
    stops: [
      { id: 'place-lang-co', name: 'Lăng Cô', description: null, image: null },
      {
        id: 'place-hai-van',
        name: 'Đèo Hải Vân',
        description: 'Ngắm biển.',
        image: { key: STOP_IMAGE_HEX, width: 1600, height: 1067 },
      },
    ],
    airportPickup: null,
  },
};

describe('routeListResponseSchema, GET /api/v1/routes', () => {
  test('reads a list of the contract', () => {
    expect(routeListResponseSchema.parse(listResponse)).toEqual(listResponse);
  });

  test('reads an empty list and no exchange rate', () => {
    const empty = { locale: 'ko', vndPerUsd: null, localesWithRoutes: [], routes: [] };

    expect(routeListResponseSchema.parse(empty)).toEqual(empty);
  });

  test('reads a route with no cover image', () => {
    const body = { ...listResponse, routes: [{ ...summary, coverImage: null }] };

    expect(routeListResponseSchema.parse(body).routes[0]?.coverImage).toBeNull();
  });

  test('leaves out fields the contract does not have', () => {
    const body = { ...listResponse, generatedAt: '2026-12-13T00:00:00Z' };

    expect(routeListResponseSchema.parse(body)).not.toHaveProperty('generatedAt');
  });

  test.each([
    ['no routes', { ...listResponse, routes: undefined }],
    ['a language the web does not have', { ...listResponse, locale: 'de' }],
    ['an exchange rate that is a string', { ...listResponse, vndPerUsd: '26000' }],
    ['an exchange rate of 0', { ...listResponse, vndPerUsd: 0 }],
    ['an unknown language with routes', { ...listResponse, localesWithRoutes: ['en', 'de'] }],
    ['a route with no price', { ...listResponse, routes: [{ ...summary, prices: [] }] }],
    [
      'a price of an unknown vehicle',
      { ...listResponse, routes: [{ ...summary, prices: [{ vehicleType: 'bus', vnd: 900_000 }] }] },
    ],
    [
      'a price with decimals',
      { ...listResponse, routes: [{ ...summary, prices: [{ vehicleType: 'seat-4', vnd: 1.5 }] }] },
    ],
    [
      'a price of 0',
      { ...listResponse, routes: [{ ...summary, prices: [{ vehicleType: 'seat-4', vnd: 0 }] }] },
    ],
    [
      'an image key that is not 32 lowercase hex digits',
      {
        ...listResponse,
        routes: [{ ...summary, coverImage: { key: '../secret', width: 10, height: 10 } }],
      },
    ],
    [
      'an image of no width',
      {
        ...listResponse,
        routes: [
          {
            ...summary,
            coverImage: { key: COVER_IMAGE_HEX, width: 0, height: 10 },
          },
        ],
      },
    ],
    [
      'a slug that is not a slug',
      { ...listResponse, routes: [{ ...summary, slug: 'Hue to Hoi An' }] },
    ],
    [
      'an alternate in an unknown language',
      { ...listResponse, routes: [{ ...summary, alternates: [{ locale: 'de', slug: 'hue' }] }] },
    ],
    [
      'a place with no English name',
      { ...listResponse, routes: [{ ...summary, origin: { ...hue, nameEn: undefined } }] },
    ],
    ['a distance of 0 km', { ...listResponse, routes: [{ ...summary, distanceKm: 0 }] }],
    [
      'a duration with decimals',
      { ...listResponse, routes: [{ ...summary, durationMinutes: 90.5 }] },
    ],
  ])('rejects a response with %s', (_case, body) => {
    expect(routeListResponseSchema.safeParse(body).success).toBe(false);
  });
});

describe('routeDetailResponseSchema, GET /api/v1/routes/{slug}', () => {
  test('reads a route of the contract', () => {
    expect(routeDetailResponseSchema.parse(detailResponse)).toEqual(detailResponse);
  });

  test('reads the airport pickup of a route from an airport', () => {
    const airportPickup = {
      whereDriverWaits: 'Cửa ra quốc nội.',
      howLongWeWait: '60 phút.',
      ifFlightIsLate: 'Tài xế theo dõi chuyến bay.',
    };
    const body = { ...detailResponse, route: { ...detailResponse.route, airportPickup } };

    expect(routeDetailResponseSchema.parse(body).route.airportPickup).toEqual(airportPickup);
  });

  test.each([
    ['no route', { ...detailResponse, route: undefined }],
    [
      'no SEO title',
      { ...detailResponse, route: { ...detailResponse.route, seoTitle: undefined } },
    ],
    [
      'included lines that are not strings',
      { ...detailResponse, route: { ...detailResponse.route, included: [1] } },
    ],
    [
      'a stop with no name',
      {
        ...detailResponse,
        route: { ...detailResponse.route, stops: [{ id: 's', description: null, image: null }] },
      },
    ],
    [
      'an airport pickup with a missing part',
      {
        ...detailResponse,
        route: { ...detailResponse.route, airportPickup: { whereDriverWaits: 'Cửa ra.' } },
      },
    ],
  ])('rejects a response with %s', (_case, body) => {
    expect(routeDetailResponseSchema.safeParse(body).success).toBe(false);
  });
});

describe('isRouteSlug, the format of a slug', () => {
  test.each(['hue-to-hoi-an', 'da-nang-airport-to-hoi-an', 'a', 'route-2', '0'])(
    'accepts %s',
    (slug) => {
      expect(isRouteSlug(slug)).toBe(true);
    },
  );

  test('accepts a slug of 100 characters', () => {
    expect(ROUTE_SLUG_MAX_LENGTH).toBe(100);
    expect(isRouteSlug('a'.repeat(100))).toBe(true);
  });

  test.each([
    ['an empty slug', ''],
    ['a slug of 101 characters', 'a'.repeat(101)],
    ['capitals', 'Hue-to-hoi-an'],
    ['a leading hyphen', '-hue'],
    ['a trailing hyphen', 'hue-'],
    ['two hyphens in a row', 'hue--hoi-an'],
    ['a space', 'hue to'],
    ['a dot segment', '..'],
    ['a slash', 'hue/hoi-an'],
    ['an accented letter', 'huế'],
    ['an encoded character', 'hue%2Fhoi'],
  ])('refuses %s', (_case, slug) => {
    expect(isRouteSlug(slug)).toBe(false);
  });
});
