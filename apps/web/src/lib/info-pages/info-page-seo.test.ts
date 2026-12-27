// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { contactWebPageLd, infoPageWebPageLd } from '~/lib/info-pages/info-page-seo';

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

  it('AC28 is a WebPage for the FAQ, whose words are the web’s own', () => {
    const page = infoPageWebPageLd('en', 'faq', {
      title: 'Private driver FAQ: booking and prices',
      description: 'Answers.',
      home: 'Home',
      name: 'FAQ',
    });

    expect(page.type).toBeUndefined();
    expect(page.url).toBe('https://site.example.test/en/faq');
    expect(page.breadcrumb?.at(-1)).toEqual({
      name: 'FAQ',
      url: 'https://site.example.test/en/faq',
    });
  });

  it('AC28 is an AboutPage for About us, with its photo at its real size when it has one', () => {
    const labels = { title: 'About', description: 'Meet.', home: 'Home', name: 'About us' };
    const imageId = 'a'.repeat(32);

    expect(infoPageWebPageLd('en', 'about', labels, null)).not.toHaveProperty('primaryImage');
    expect(
      infoPageWebPageLd('en', 'about', labels, { key: imageId, width: 1600, height: 1200 }),
    ).toMatchObject({
      type: 'AboutPage',
      primaryImage: {
        url: `https://site.example.test/media/${imageId}.jpg`,
        width: 1600,
        height: 1200,
      },
    });
  });
});

describe('contactWebPageLd', () => {
  it('AC28 is a ContactPage with the title without the brand, the meta description and Home → Contact', () => {
    expect(
      contactWebPageLd('fr', {
        title: 'Contacter nos chauffeurs',
        description: 'Écrivez-nous.',
        home: 'Accueil',
        name: 'Nous contacter',
      }),
    ).toEqual({
      type: 'ContactPage',
      url: 'https://site.example.test/fr/contact',
      name: 'Contacter nos chauffeurs',
      description: 'Écrivez-nous.',
      inLanguage: 'fr',
      breadcrumb: [
        { name: 'Accueil', url: 'https://site.example.test/fr' },
        { name: 'Nous contacter', url: 'https://site.example.test/fr/contact' },
      ],
    });
  });
});
