// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { infoPageWebPageLd } from '~/lib/info-pages/info-page-seo';

// The JSON-LD of an information page (SEO section of the SPEC of Epic PCAR-152, "Kỹ thuật"; AC28): the WebPage and the
// two steps of its breadcrumb, with the words the page shows.

// next-intl's createNavigation imports next/navigation, which Vitest cannot resolve: a faithful stub of getPathname, as
// in alternates.test.ts (localePrefix 'always').
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

describe('infoPageWebPageLd', () => {
  it('AC28 has the title without the brand, the meta description, the language tag and Home → the page', () => {
    expect(
      infoPageWebPageLd('zh', 'terms', {
        title: '带司机包车预订服务条款',
        description: '价格、付款。',
        home: '首页',
        name: '服务条款',
      }),
    ).toEqual({
      url: 'https://site.example.test/zh/terms',
      name: '带司机包车预订服务条款',
      description: '价格、付款。',
      inLanguage: 'zh-Hans',
      breadcrumb: [
        { name: '首页', url: 'https://site.example.test/zh' },
        { name: '服务条款', url: 'https://site.example.test/zh/terms' },
      ],
    });
  });
});
