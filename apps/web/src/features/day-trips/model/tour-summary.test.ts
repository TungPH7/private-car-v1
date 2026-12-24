// @vitest-environment node
import { createFormatter } from 'next-intl';
import { describe, expect, test } from 'vitest';

import { type Locale } from '~/config/i18n';
import { tourSummaryValues } from '~/features/day-trips/model/tour-summary';
import { type ItineraryItem, type TourDetail } from '~/lib/tours/tour-schema';

// Epic PCAR-104, Story PCAR-112. What the summary sentence of a tour page says (USR-TRIP02.8; "Câu tóm tắt đầu trang" of
// the SEO section of the SPEC): the start city, the duration and the lowest price as the top of the page writes them,
// the names of the first four places of the itinerary at most, joined as the language of the page joins them, and the
// cars with a price.

const place = (name: string): ItineraryItem => ({
  kind: 'PLACE',
  time: null,
  place: { id: `place-${name}`, name, description: null, image: null },
});
const note = (text: string): ItineraryItem => ({ kind: 'TEXT', time: '12:00', text });

type SummaryTour = Pick<TourDetail, 'startPlace' | 'durationMinutes' | 'prices' | 'itinerary'>;

/** Hue City Tour – 3 Sites, as the example of the SPEC. */
const HUE_CITY_TOUR: SummaryTour = {
  startPlace: { id: 'place-hue', name: 'Hue' },
  durationMinutes: 480,
  prices: [
    { vehicleType: 'seat-4', vnd: 700_000 },
    { vehicleType: 'seat-7', vnd: 800_000 },
  ],
  itinerary: [
    note('Pickup at your hotel'),
    place('Imperial City'),
    place('Thien Mu Pagoda'),
    note('Lunch'),
    place('Khai Dinh Tomb'),
    note('Back at your hotel'),
  ],
};

function valuesOf(
  tour: Partial<SummaryTour> = {},
  { locale = 'en', vndPerUsd = 26_000 }: { locale?: Locale; vndPerUsd?: number | null } = {},
) {
  const values = tourSummaryValues(
    locale,
    createFormatter({ locale }),
    { ...HUE_CITY_TOUR, ...tour },
    vndPerUsd,
  );
  // The spaces of Intl as plain spaces.
  return {
    ...values,
    duration: values.duration.replace(/\s/g, ' '),
    price: values.price.replace(/\s/g, ' '),
  };
}

describe('tourSummaryValues', () => {
  test('gives the start city, the duration, the places, the lowest price with USD and both cars', () => {
    expect(valuesOf()).toEqual({
      city: 'Hue',
      duration: '≈ 8 hours',
      sites: 'Imperial City, Thien Mu Pagoda and Khai Dinh Tomb',
      siteCount: 3,
      price: '700,000 VND (~$27)',
      vehicles: 'both',
    });
  });

  test('names the first four places at most, in the order of the itinerary, and never a free text', () => {
    const itinerary = [note('Pickup'), ...['A', 'B', 'C', 'D', 'E'].map(place)];

    expect(valuesOf({ itinerary })).toMatchObject({ sites: 'A, B, C and D', siteCount: 4 });
  });

  test('has no place to name for an itinerary with free text only, or with no row', () => {
    expect(valuesOf({ itinerary: [note('Lunch')] })).toMatchObject({ sites: '', siteCount: 0 });
    expect(valuesOf({ itinerary: [] })).toMatchObject({ sites: '', siteCount: 0 });
  });

  test.each([
    ['en', 'A, B and C'],
    ['vi', 'A, B và C'],
    ['ko', 'A, B 및 C'],
    ['zh', 'A、B和C'],
    ['ja', 'A、B、C'],
    ['fr', 'A, B et C'],
  ] as const)('joins the places as %s does: %s', (locale, sites) => {
    expect(valuesOf({ itinerary: ['A', 'B', 'C'].map(place) }, { locale }).sites).toBe(sites);
  });

  test('takes the lowest price, whatever the order of the cars', () => {
    const prices = [
      { vehicleType: 'seat-4' as const, vnd: 900_000 },
      { vehicleType: 'seat-7' as const, vnd: 850_000 },
    ];

    expect(valuesOf({ prices }).price).toBe('850,000 VND (~$33)');
  });

  test('names the one car with a price', () => {
    expect(valuesOf({ prices: [{ vehicleType: 'seat-4', vnd: 700_000 }] }).vehicles).toBe('four');
    expect(valuesOf({ prices: [{ vehicleType: 'seat-7', vnd: 700_000 }] }).vehicles).toBe('seven');
  });

  test('writes the price in VND only with no exchange rate', () => {
    expect(valuesOf({}, { vndPerUsd: null }).price).toBe('700,000 VND');
  });

  test('writes the duration and the price as Vietnamese does', () => {
    expect(valuesOf({ durationMinutes: 270 }, { locale: 'vi' })).toMatchObject({
      duration: '≈ 4 giờ 30 phút',
      price: '700.000 VND (~$27)',
    });
  });
});
