// @vitest-environment node
import { describe, expect, test, vi } from 'vitest';

import { hourlyHireWebPageLd } from '~/lib/tours/hourly-hire-seo';
import { type HourlyPackage } from '~/lib/tours/tour-schema';

// Epic PCAR-104, Story PCAR-118. The WebPage of the JSON-LD of the page of the hourly car hire (SEO section of the SPEC,
// USR-TRIP03 "Technical"; AC11): the breadcrumb Home → Hourly car hire, and the Product with one Offer per package and
// car with a price. The origin is the SITE_URL of vitest.config.ts; next-intl's getPathname is mocked as in
// alternates.test.ts, as createNavigation does not resolve `next/navigation` in Vitest.
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

const ORIGIN = 'https://site.example.test';

const PACKAGES: HourlyPackage[] = [
  {
    id: 'package-4-hours',
    hours: 4,
    kmLimit: 50,
    prices: [
      { vehicleType: 'seat-4', vnd: 800_000, extraHourVnd: 150_000, extraKmVnd: 8_000 },
      { vehicleType: 'seat-7', vnd: 1_000_000, extraHourVnd: 200_000, extraKmVnd: 10_000 },
    ],
  },
  {
    id: 'package-8-hours',
    hours: 8,
    kmLimit: 100,
    prices: [{ vehicleType: 'seat-4', vnd: 1_300_000, extraHourVnd: null, extraKmVnd: null }],
  },
];

const LABELS = {
  title: 'Hourly car hire: Da Nang, Hoi An, Hue',
  description: 'Hire a car with a driver by the hour in Da Nang, Hoi An and Hue.',
  heading: 'Hourly car hire with a driver',
  home: 'Home',
  hourlyHire: 'Hourly car hire',
  offer: ({ hours, kmLimit }: HourlyPackage, vehicleType: string) => ({
    name: `${hours} hours, up to ${kmLimit} km, ${vehicleType}`,
    description: 'Price per car.',
  }),
};

describe('hourlyHireWebPageLd', () => {
  test('AC11 is the page in its language, with the breadcrumb Home → Hourly car hire', () => {
    expect(hourlyHireWebPageLd('vi', PACKAGES, LABELS)).toMatchObject({
      url: `${ORIGIN}/vi/hourly-car-hire`,
      name: 'Hourly car hire: Da Nang, Hoi An, Hue',
      description: 'Hire a car with a driver by the hour in Da Nang, Hoi An and Hue.',
      inLanguage: 'vi',
      breadcrumb: [
        { name: 'Home', url: `${ORIGIN}/vi` },
        { name: 'Hourly car hire', url: `${ORIGIN}/vi/hourly-car-hire` },
      ],
    });
  });

  test('AC11 has a Product named by the H1, with one Offer per package and car with a price, and no extra price', () => {
    expect(hourlyHireWebPageLd('en', PACKAGES, LABELS).product).toEqual({
      name: 'Hourly car hire with a driver',
      description: 'Hire a car with a driver by the hour in Da Nang, Hoi An and Hue.',
      offers: [
        {
          name: '4 hours, up to 50 km, seat-4',
          description: 'Price per car.',
          priceVnd: 800_000,
        },
        {
          name: '4 hours, up to 50 km, seat-7',
          description: 'Price per car.',
          priceVnd: 1_000_000,
        },
        {
          name: '8 hours, up to 100 km, seat-4',
          description: 'Price per car.',
          priceVnd: 1_300_000,
        },
      ],
    });
  });
});
