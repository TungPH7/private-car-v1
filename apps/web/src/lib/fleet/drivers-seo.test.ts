// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { driversWebPageLd } from '~/lib/fleet/drivers-seo';

// The JSON-LD of /drivers (USR-FLT02 of the SEO section of the SPEC of Epic PCAR-154; AC11, NFR9).

// next-intl's createNavigation imports next/navigation, which Vitest cannot resolve: a faithful stub of getPathname, as
// in alternates.test.ts (localePrefix 'always').
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

describe('driversWebPageLd', () => {
  it('AC11 is a WebPage with its breadcrumb Home → Our drivers, and no image', () => {
    expect(
      driversWebPageLd('zh', {
        title: '认识司机',
        description: '照片、语言。',
        home: '首页',
        name: '我们的司机',
      }),
    ).toEqual({
      url: 'https://site.example.test/zh/drivers',
      name: '认识司机',
      description: '照片、语言。',
      inLanguage: 'zh-Hans',
      breadcrumb: [
        { name: '首页', url: 'https://site.example.test/zh' },
        { name: '我们的司机', url: 'https://site.example.test/zh/drivers' },
      ],
    });
  });
});
