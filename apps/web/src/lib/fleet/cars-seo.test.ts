// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { carsWebPageLd, firstCarWithImage } from '~/lib/fleet/cars-seo';
import { carOf, COMPLETE_CAR, EMPTY_CAR } from '~/testing/vehicle-types';

// The SEO of /cars (USR-FLT01 of the SEO section of the SPEC of Epic PCAR-154; AC11): which photo the page shares, and
// the WebPage of its JSON-LD with its breadcrumb.

// next-intl's createNavigation imports next/navigation, which Vitest cannot resolve: a faithful stub of getPathname, as
// in alternates.test.ts (localePrefix 'always').
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

describe('firstCarWithImage', () => {
  it('AC11 is the first car, in the order of the page, that has a photo', () => {
    const sevenSeats = carOf({ code: 'seat-7' });

    expect(firstCarWithImage([COMPLETE_CAR, sevenSeats])).toBe(COMPLETE_CAR);
    expect(firstCarWithImage([EMPTY_CAR, sevenSeats])).toBe(sevenSeats);
  });

  it('AC11 is none while no car has a photo: the page has the shared image of the site', () => {
    expect(firstCarWithImage([EMPTY_CAR])).toBeNull();
    expect(firstCarWithImage([])).toBeNull();
  });
});

describe('carsWebPageLd', () => {
  const LABELS = {
    title: '带司机的车',
    description: '车型、乘客。',
    home: '首页',
    name: '我们的车辆',
  };

  it('AC11 has the title without the brand, the meta description, the language tag and Home → Our cars', () => {
    expect(carsWebPageLd('zh', LABELS, null)).toEqual({
      url: 'https://site.example.test/zh/cars',
      name: '带司机的车',
      description: '车型、乘客。',
      inLanguage: 'zh-Hans',
      breadcrumb: [
        { name: '首页', url: 'https://site.example.test/zh' },
        { name: '我们的车辆', url: 'https://site.example.test/zh/cars' },
      ],
    });
  });

  it('AC11 has the photo of the first car as its main image, at its real size', () => {
    expect(carsWebPageLd('en', LABELS, COMPLETE_CAR.image).primaryImage).toEqual({
      url: `https://site.example.test/media/${'a'.repeat(32)}.jpg`,
      width: 1280,
      height: 720,
    });
  });
});
