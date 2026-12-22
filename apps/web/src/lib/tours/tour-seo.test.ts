// @vitest-environment node
import { describe, expect, test, vi } from 'vitest';

import { type VehicleType } from '~/lib/routes/route-schema';
import { DAY_TRIPS_HREF, tourHref } from '~/lib/tours/tour-href';
import { type TourDetail } from '~/lib/tours/tour-schema';
import { tourHrefs, tourWebPageLd } from '~/lib/tours/tour-seo';

// Epic PCAR-104, Story PCAR-112. What a tour page tells search engines (SEO section of the SPEC, USR-TRIP02
// "Technical"): the href of each published version by its own slug, for the canonical and hreflang (AC8), and the
// WebPage of its JSON-LD, with the breadcrumb Home → Day trips → the tour, the cover, and the Product with one Offer per
// car with a price. The origin is the SITE_URL of vitest.config.ts; next-intl's getPathname is mocked as in
// alternates.test.ts, as createNavigation does not resolve `next/navigation` in Vitest.
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

const ORIGIN = 'https://site.example.test';
const COVER_IMAGE_HEX = '0123456789abcdef0123456789abcdef';
const DESCRIPTION =
  'Hue City Tour by private car and driver: Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price per car, 4- or 7-seat. Message us to book your day trip.';

/** Huế City Tour – 3 điểm at /en, as the example of the SPEC. */
function hueCityTour(overrides: Partial<TourDetail> = {}): TourDetail {
  return {
    id: 'tour-hue-3',
    slug: 'hue-city-tour-3-sites',
    name: 'Hue City Tour – 3 Sites',
    startPlace: { id: 'place-hue', name: 'Hue' },
    durationMinutes: 480,
    prices: [
      { vehicleType: 'seat-4', vnd: 700_000 },
      { vehicleType: 'seat-7', vnd: 800_000 },
    ],
    coverImage: { key: COVER_IMAGE_HEX, width: 1280, height: 854 },
    alternates: [
      { locale: 'en', slug: 'hue-city-tour-3-sites' },
      { locale: 'vi', slug: 'hue-city-tour-3-diem' },
      { locale: 'fr', slug: 'hue-city-tour-3-sites' },
    ],
    nameEn: 'Hue City Tour – 3 Sites',
    seoTitle: 'Hue City Tour, 3 Sites by Private Car',
    seoDescription: DESCRIPTION,
    intro: null,
    included: [],
    excluded: [],
    itinerary: [],
    ...overrides,
  };
}

const OFFERS: Record<VehicleType, { name: string; description: string }> = {
  'seat-4': { name: '4-seat car', description: 'Price per car. Fits up to 3 passengers.' },
  'seat-7': { name: '7-seat car', description: 'Price per car. Fits up to 6 passengers.' },
};

const LABELS = {
  home: 'Home',
  dayTrips: 'Day trips',
  offer: (vehicleType: VehicleType) => OFFERS[vehicleType],
};

describe('tourHref', () => {
  test('is the logical href of the page of a tour by its slug, under the list of day trips', () => {
    expect(DAY_TRIPS_HREF).toBe('/day-trips');
    expect(tourHref('hue-dmz-tour')).toBe('/day-trips/hue-dmz-tour');
  });
});

describe('tourHrefs', () => {
  test('AC8 gives each language with a published translation the href of its own slug, and no other language', () => {
    expect(tourHrefs(hueCityTour())).toEqual({
      en: '/day-trips/hue-city-tour-3-sites',
      vi: '/day-trips/hue-city-tour-3-diem',
      fr: '/day-trips/hue-city-tour-3-sites',
    });
  });
});

describe('tourWebPageLd', () => {
  const URL_EN = `${ORIGIN}/en/day-trips/hue-city-tour-3-sites`;

  test('AC8 names the WebPage by the title of the translation and describes it by its meta description, in its language', () => {
    expect(tourWebPageLd('en', hueCityTour(), LABELS)).toMatchObject({
      url: URL_EN,
      name: 'Hue City Tour, 3 Sites by Private Car',
      description: DESCRIPTION,
      inLanguage: 'en',
    });
  });

  test('AC8 gives the breadcrumb Home → Day trips → the name of the tour, with absolute URLs', () => {
    expect(tourWebPageLd('en', hueCityTour(), LABELS).breadcrumb).toEqual([
      { name: 'Home', url: `${ORIGIN}/en` },
      { name: 'Day trips', url: `${ORIGIN}/en/day-trips` },
      { name: 'Hue City Tour – 3 Sites', url: URL_EN },
    ]);
  });

  test('gives the cover at /media/<key>.jpg of the site, with the size of the api', () => {
    expect(tourWebPageLd('en', hueCityTour(), LABELS).primaryImage).toEqual({
      url: `${ORIGIN}/media/${COVER_IMAGE_HEX}.jpg`,
      width: 1280,
      height: 854,
    });
  });

  test('has no main image for a tour with no cover', () => {
    expect(
      tourWebPageLd('en', hueCityTour({ coverImage: null }), LABELS).primaryImage,
    ).toBeUndefined();
  });

  test('AC8 gives the Product the name of the H1, the meta description, and one Offer per car with its price in VND', () => {
    expect(tourWebPageLd('en', hueCityTour(), LABELS).product).toEqual({
      name: 'Hue City Tour – 3 Sites',
      description: DESCRIPTION,
      offers: [
        { ...OFFERS['seat-4'], priceVnd: 700_000 },
        { ...OFFERS['seat-7'], priceVnd: 800_000 },
      ],
    });
  });

  test('gives a tour with only the price of a 4-seat car one Offer', () => {
    const tour = hueCityTour({ prices: [{ vehicleType: 'seat-4', vnd: 900_000 }] });

    expect(tourWebPageLd('en', tour, LABELS).product?.offers).toEqual([
      { ...OFFERS['seat-4'], priceVnd: 900_000 },
    ]);
  });

  test('gives the Chinese version its own URL, and its language as zh-Hans', () => {
    expect(tourWebPageLd('zh', hueCityTour(), LABELS)).toMatchObject({
      url: `${ORIGIN}/zh/day-trips/hue-city-tour-3-sites`,
      inLanguage: 'zh-Hans',
    });
  });
});
