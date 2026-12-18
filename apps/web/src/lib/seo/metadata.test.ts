import { describe, expect, test, vi } from 'vitest';

import { buildPageMetadata, buildSiteMetadata } from '~/lib/seo/metadata';

// The head tags of the web (SEO section of the SPEC of PCAR-8, "Chung cho mọi trang của web" and USR-HOME01; AC32).
// buildPageMetadata → localizedAlternates → getPathname (next-intl). Mock như alternates.test.ts (createNavigation
// không resolve `next/navigation` trong Vitest); kiểm logic ghép metadata của ta.
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

const HOME_VI = {
  locale: 'vi',
  brandName: 'Lantern Drivers',
  title: 'Thuê xe riêng có tài xế ở miền Trung',
  description: 'Thuê xe riêng có tài xế miền Trung: Đà Nẵng, Hội An, Huế.',
  pathname: '/',
};

describe('buildSiteMetadata', () => {
  const site = {
    locale: 'en',
    brandName: 'Lantern Drivers',
    siteUrl: 'https://private-car-v1-dev.ao.t2g.io.vn',
    indexing: true,
  };

  test('resolves relative URLs against the public URL of the environment', () => {
    expect(buildSiteMetadata(site).metadataBase).toEqual(
      new URL('https://private-car-v1-dev.ao.t2g.io.vn'),
    );
  });

  test('AC30 puts the brand of the configuration last in every title, and alone where a page has none', () => {
    expect(buildSiteMetadata({ ...site, brandName: 'Hoi An Cars' }).title).toEqual({
      default: 'Hoi An Cars',
      template: '%s · Hoi An Cars',
    });
  });

  test('AC32 gives every page a large image Twitter card and the Open Graph of the site in its language', () => {
    const metadata = buildSiteMetadata({ ...site, locale: 'zh' });

    expect(metadata.twitter).toEqual({ card: 'summary_large_image' });
    expect(metadata.openGraph).toEqual({
      type: 'website',
      siteName: 'Lantern Drivers',
      locale: 'zh_CN',
      alternateLocale: ['en_US', 'vi_VN', 'ko_KR', 'ja_JP', 'fr_FR'],
    });
  });

  test('has no meta description of its own: the error pages are not indexed and need none', () => {
    expect(buildSiteMetadata(site)).not.toHaveProperty('description');
  });

  test('writes the naver-site-verification tag when the environment has its code', () => {
    expect(buildSiteMetadata({ ...site, naverSiteVerification: 'abc123' }).verification).toEqual({
      other: { 'naver-site-verification': 'abc123' },
    });
  });

  test('writes no naver-site-verification tag when the environment has no code', () => {
    expect(buildSiteMetadata(site)).not.toHaveProperty('verification');
  });

  test('AC34 marks every page noindex while the indexing flag of the environment is off', () => {
    expect(buildSiteMetadata({ ...site, indexing: false }).robots).toEqual({
      index: false,
      follow: false,
    });
  });

  test('AC34 lets every page be indexed once the indexing flag is on', () => {
    expect(buildSiteMetadata({ ...site, indexing: true })).not.toHaveProperty('robots');
  });
});

describe('buildPageMetadata', () => {
  test('AC32 gives the title and the meta description of the page', () => {
    const metadata = buildPageMetadata(HOME_VI);

    expect(metadata.title).toBe('Thuê xe riêng có tài xế ở miền Trung');
    expect(metadata.description).toBe(HOME_VI.description);
  });

  test('AC32 gives the canonical of the page itself, and hreflang to the six languages and x-default to /en', () => {
    expect(buildPageMetadata(HOME_VI).alternates).toEqual({
      canonical: '/vi',
      languages: {
        en: '/en',
        vi: '/vi',
        ko: '/ko',
        'zh-Hans': '/zh',
        ja: '/ja',
        fr: '/fr',
        'x-default': '/en',
      },
    });
  });

  test('AC32 gives the Open Graph of the page: its own title without the brand, its description, url and locale', () => {
    expect(buildPageMetadata(HOME_VI).openGraph).toEqual({
      type: 'website',
      siteName: 'Lantern Drivers',
      title: 'Thuê xe riêng có tài xế ở miền Trung',
      description: HOME_VI.description,
      url: '/vi',
      locale: 'vi_VN',
      alternateLocale: ['en_US', 'ko_KR', 'zh_CN', 'ja_JP', 'fr_FR'],
    });
  });

  test('keeps the shared image of the parent segments, which its own Open Graph would otherwise replace', () => {
    const images = [
      { url: 'https://site.example.test/vi/opengraph-image', width: 1200, height: 630, alt: 'Alt' },
    ];

    expect(buildPageMetadata({ ...HOME_VI, images }).openGraph).toMatchObject({ images });
  });

  test('AC32 gives the shared image the alt of the page, og:image:alt', () => {
    const images = [
      { url: 'https://site.example.test/vi/opengraph-image', width: 1200, height: 630 },
    ];
    const imageAlt = 'Lantern Drivers: thuê xe riêng có tài xế khắp miền Trung';

    expect(buildPageMetadata({ ...HOME_VI, images, imageAlt }).openGraph).toMatchObject({
      images: [{ url: 'https://site.example.test/vi/opengraph-image', width: 1200, alt: imageAlt }],
    });
  });

  test('gives the alt to a shared image given as a URL alone', () => {
    const url = new URL('https://site.example.test/en/opengraph-image');

    expect(buildPageMetadata({ ...HOME_VI, images: url, imageAlt: 'Alt' }).openGraph).toMatchObject(
      { images: [{ url, alt: 'Alt' }] },
    );
  });

  test('has no images of its own when the parent segments have none', () => {
    expect(buildPageMetadata(HOME_VI).openGraph).not.toHaveProperty('images');
  });

  test('an indexed page sets no robots tag of its own', () => {
    expect(buildPageMetadata(HOME_VI).robots).toBeUndefined();
  });

  test('noindex page → robots noindex/nofollow, no alternates', () => {
    const metadata = buildPageMetadata({ ...HOME_VI, pathname: '/account', index: false });

    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.alternates).toBeUndefined();
    expect(metadata.openGraph).toBeUndefined();
  });

  // Epic PCAR-52, the route list (USR-ROUT01 "Technical").
  const ROUTES_EN = {
    locale: 'en',
    brandName: 'Lantern Drivers',
    title: 'Private car routes: Da Nang, Hoi An, Hue',
    description:
      'Fixed price per car on every route between Da Nang, Hoi An and Hue, in 4- or 7-seat cars. See prices in VND and USD, then message us to book your ride.',
    pathname: '/routes',
  };

  test('AC14 lists in hreflang only the languages given, the languages with a visible route', () => {
    expect(buildPageMetadata({ ...ROUTES_EN, languages: ['en', 'fr'] }).alternates).toEqual({
      canonical: '/en/routes',
      languages: { en: '/en/routes', fr: '/fr/routes', 'x-default': '/en/routes' },
    });
  });

  test('AC14 an empty page of an indexed host has noindex, follow, and no canonical or hreflang', () => {
    const metadata = buildPageMetadata({ ...ROUTES_EN, empty: true, indexing: true });

    expect(metadata.robots).toEqual({ index: false, follow: true });
    expect(metadata.alternates).toBeUndefined();
    expect(metadata.openGraph).toBeUndefined();
  });

  test('AC14 an empty page keeps its title and meta description', () => {
    const metadata = buildPageMetadata({ ...ROUTES_EN, empty: true, indexing: true });

    expect(metadata.title).toBe(ROUTES_EN.title);
    expect(metadata.description).toBe(ROUTES_EN.description);
  });

  test('AC34 an empty page of a host not indexed sets no robots tag, so the noindex, nofollow of the layout stays', () => {
    const metadata = buildPageMetadata({ ...ROUTES_EN, empty: true, indexing: false });

    expect(metadata).not.toHaveProperty('robots');
    expect(metadata.alternates).toBeUndefined();
  });

  test('AC14 a page with content, once the first route shows, has no robots tag of its own', () => {
    expect(
      buildPageMetadata({ ...ROUTES_EN, empty: false, indexing: true, languages: ['en'] }),
    ).not.toHaveProperty('robots');
  });

  // Epic PCAR-52, the route page (USR-ROUT02 "Technical"; AC26): its slug differs by language, and only the languages
  // with a published translation have a version.
  const HOI_AN_TO_HUE_FR = {
    locale: 'fr',
    brandName: 'Lantern Drivers',
    title: 'Transfert privé de Hoi An à Hué',
    description: 'De Hoi An à Hué en voiture privée.',
    pathname: '/routes/hoi-an-a-hue',
    hrefs: { en: '/routes/hoi-an-to-hue', ko: '/routes/hoi-an-to-hue', fr: '/routes/hoi-an-a-hue' },
  };

  test('AC26 gives a page whose slug differs by language the canonical of itself and hreflang to each version by its own slug', () => {
    expect(buildPageMetadata(HOI_AN_TO_HUE_FR).alternates).toEqual({
      canonical: '/fr/routes/hoi-an-a-hue',
      languages: {
        en: '/en/routes/hoi-an-to-hue',
        ko: '/ko/routes/hoi-an-to-hue',
        fr: '/fr/routes/hoi-an-a-hue',
        'x-default': '/en/routes/hoi-an-to-hue',
      },
    });
  });

  test('AC26 gives the og:url of a page whose slug differs by language as its own canonical', () => {
    expect(buildPageMetadata(HOI_AN_TO_HUE_FR).openGraph).toMatchObject({
      url: '/fr/routes/hoi-an-a-hue',
      title: HOI_AN_TO_HUE_FR.title,
      description: HOI_AN_TO_HUE_FR.description,
      locale: 'fr_FR',
    });
  });

  test('AC26 lists in og:locale:alternate only the other languages its hreflang lists', () => {
    expect(buildPageMetadata(HOI_AN_TO_HUE_FR).openGraph).toMatchObject({
      locale: 'fr_FR',
      alternateLocale: ['en_US', 'ko_KR'],
    });
  });

  test('AC14 lists in og:locale:alternate only the other languages with a visible route', () => {
    expect(
      buildPageMetadata({ ...ROUTES_EN, languages: ['en', 'ko', 'fr'] }).openGraph,
    ).toMatchObject({ locale: 'en_US', alternateLocale: ['ko_KR', 'fr_FR'] });
  });

  test('has no x-default for a page with no English version', () => {
    expect(
      buildPageMetadata({ ...HOI_AN_TO_HUE_FR, hrefs: { fr: '/routes/hoi-an-a-hue' } }).alternates,
    ).toEqual({
      canonical: '/fr/routes/hoi-an-a-hue',
      languages: { fr: '/fr/routes/hoi-an-a-hue' },
    });
  });

  test('omits description when not provided (exactOptionalPropertyTypes)', () => {
    const metadata = buildPageMetadata({
      locale: 'en',
      brandName: 'Lantern Drivers',
      title: 'X',
      pathname: '/x',
      index: false,
    });
    expect('description' in metadata).toBe(false);
  });
});
