// @vitest-environment node
import { describe, expect, test, vi } from 'vitest';

import { type RouteDetail, type VehicleType } from '~/lib/routes/route-schema';
import { routeHref, routeHrefs, routeWebPageLd } from '~/lib/routes/route-seo';

// Epic PCAR-52, Story PCAR-73. What a route page tells search engines (SEO section of the SPEC, USR-ROUT02 "Technical"):
// the href of each published version by its own slug, for the canonical and hreflang (AC26), and the WebPage of its
// JSON-LD, with the breadcrumb Home → Routes → the route, the cover, and the Product with one Offer per car with a price
// (AC31). The origin is the SITE_URL of vitest.config.ts; next-intl's getPathname is mocked as in alternates.test.ts, as
// createNavigation does not resolve `next/navigation` in Vitest.
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

const ORIGIN = 'https://site.example.test';
const COVER_KEY = '0123456789abcdef0123456789abcdef';
const DESCRIPTION =
  'Da Nang to Hoi An by private car: about 1 hour, 30 km. Fixed price per car in a 4- or 7-seat car, with a local driver. Message us to book your ride today.';

/** Đà Nẵng → Hội An at /en, as the example of the SPEC. */
function daNangToHoiAn(overrides: Partial<RouteDetail> = {}): RouteDetail {
  return {
    id: 'route-dn-ha',
    slug: 'da-nang-to-hoi-an',
    name: 'Da Nang to Hoi An private car',
    origin: { id: 'p-dn', name: 'Da Nang', nameEn: 'Da Nang', isAirport: false },
    destination: { id: 'p-ha', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false },
    distanceKm: 30,
    durationMinutes: 60,
    prices: [
      { vehicleType: 'seat-4', vnd: 1_200_000 },
      { vehicleType: 'seat-7', vnd: 1_500_000 },
    ],
    coverImage: { key: COVER_KEY, width: 1280, height: 854 },
    alternates: [
      { locale: 'en', slug: 'da-nang-to-hoi-an' },
      { locale: 'vi', slug: 'da-nang-di-hoi-an' },
      { locale: 'fr', slug: 'da-nang-a-hoi-an' },
    ],
    seoTitle: 'Da Nang to Hoi An Private Car with Driver',
    seoDescription: DESCRIPTION,
    intro: null,
    included: [],
    excluded: [],
    stops: [],
    airportPickup: null,
    ...overrides,
  };
}

const OFFERS: Record<VehicleType, { name: string; description: string }> = {
  'seat-4': { name: '4-seat car', description: 'Price per car. Fits up to 3 passengers.' },
  'seat-7': { name: '7-seat car', description: 'Price per car. Fits up to 6 passengers.' },
};

const LABELS = {
  home: 'Home',
  routes: 'Routes',
  offer: (vehicleType: VehicleType) => OFFERS[vehicleType],
};

describe('routeHref', () => {
  test('is the logical href of the page of a route by its slug', () => {
    expect(routeHref('hoi-an-to-hue')).toBe('/routes/hoi-an-to-hue');
  });
});

describe('routeHrefs', () => {
  test('AC26 gives each language with a published translation the href of its own slug, and no other language', () => {
    expect(routeHrefs(daNangToHoiAn())).toEqual({
      en: '/routes/da-nang-to-hoi-an',
      vi: '/routes/da-nang-di-hoi-an',
      fr: '/routes/da-nang-a-hoi-an',
    });
  });
});

describe('routeWebPageLd', () => {
  const URL_EN = `${ORIGIN}/en/routes/da-nang-to-hoi-an`;

  test('names the WebPage by the title of the translation and describes it by its meta description, in its language', () => {
    expect(routeWebPageLd('en', daNangToHoiAn(), LABELS)).toMatchObject({
      url: URL_EN,
      name: 'Da Nang to Hoi An Private Car with Driver',
      description: DESCRIPTION,
      inLanguage: 'en',
    });
  });

  test('gives the breadcrumb Home → Routes → the name of the route, with absolute URLs', () => {
    expect(routeWebPageLd('en', daNangToHoiAn(), LABELS).breadcrumb).toEqual([
      { name: 'Home', url: `${ORIGIN}/en` },
      { name: 'Routes', url: `${ORIGIN}/en/routes` },
      { name: 'Da Nang to Hoi An private car', url: URL_EN },
    ]);
  });

  test('gives the cover at /media/<key>.jpg of the site, with the size of the api', () => {
    expect(routeWebPageLd('en', daNangToHoiAn(), LABELS).primaryImage).toEqual({
      url: `${ORIGIN}/media/${COVER_KEY}.jpg`,
      width: 1280,
      height: 854,
    });
  });

  test('has no main image for a route with no cover', () => {
    expect(
      routeWebPageLd('en', daNangToHoiAn({ coverImage: null }), LABELS).primaryImage,
    ).toBeUndefined();
  });

  test('AC31 gives the Product the name of the H1, the meta description, and one Offer per car with its price in VND', () => {
    expect(routeWebPageLd('en', daNangToHoiAn(), LABELS).product).toEqual({
      name: 'Da Nang to Hoi An private car',
      description: DESCRIPTION,
      offers: [
        {
          name: '4-seat car',
          description: 'Price per car. Fits up to 3 passengers.',
          priceVnd: 1_200_000,
        },
        {
          name: '7-seat car',
          description: 'Price per car. Fits up to 6 passengers.',
          priceVnd: 1_500_000,
        },
      ],
    });
  });

  test('gives a route with only the price of a 4-seat car one Offer', () => {
    const route = daNangToHoiAn({ prices: [{ vehicleType: 'seat-4', vnd: 900_000 }] });

    expect(routeWebPageLd('en', route, LABELS).product?.offers).toEqual([
      { ...OFFERS['seat-4'], priceVnd: 900_000 },
    ]);
  });

  test('gives the French version its own URL, language and slug', () => {
    const route = daNangToHoiAn({
      slug: 'da-nang-a-hoi-an',
      name: 'Voiture privée de Da Nang à Hoi An',
    });

    expect(routeWebPageLd('fr', route, LABELS)).toMatchObject({
      url: `${ORIGIN}/fr/routes/da-nang-a-hoi-an`,
      inLanguage: 'fr',
    });
  });

  test('writes the language of a Chinese version as zh-Hans', () => {
    expect(routeWebPageLd('zh', daNangToHoiAn(), LABELS).inLanguage).toBe('zh-Hans');
  });
});
