import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { type APIRequestContext, expect } from '@playwright/test';

import { test } from './support/fixtures';
import {
  graphOf,
  headingsOf,
  headOf,
  htmlOf,
  jsonLdScriptsOf,
  linksOf,
  metaContents,
  nodeOf,
  originOf,
  sitemapUrlsOf,
  tagsOf,
  titlesOf,
} from './support/html';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-104 (Story PCAR-112, Sub-task PCAR-114). The SEO of the page of a tour /{locale}/day-trips/{slug} (SEO
// section of the SPEC, USR-TRIP02 and Kiểm 5–12 and 15): the title and meta description of the translation, the
// canonical and hreflang, the Open Graph and the one JSON-LD (AC8); the 404 page of a tour with no page in the language
// (AC8); the tour pages in the sitemap, and the 308 of an old slug (AC9). Read on the responses the server sends,
// before any script runs, as a crawler reads them.
//
// The tests on the seed are tagged @local: they need an api with the data of the dev profile (PCAR-110) and the indexing
// flag on, which the apps this machine starts have. The seed has no old slug, and its tours have their six languages or
// all but one, so the three languages of AC8 and the old slug run on a web of their own, on a stub api, with the
// indexing flag on.

const BRAND = 'Lantern Drivers';
const COVER_OF_DMZ_TOUR = '5eed0000000000000000000000000012';

/** Hue City Tour – 3 Sites in the seed, as "Dữ liệu thử" of the SEO section of the SPEC writes it. */
const HUE_CITY_TOUR = [
  {
    path: '/en/day-trips/hue-city-tour-3-sites',
    lang: 'en',
    name: 'Hue City Tour – 3 Sites',
    title: 'Hue City Tour, 3 Sites by Private Car',
    description:
      'Hue City Tour by private car and driver: Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price per car, 4- or 7-seat. Message us to book your day trip.',
  },
  {
    path: '/vi/day-trips/hue-city-tour-3-diem',
    lang: 'vi',
    name: 'Huế City Tour – 3 Điểm',
    title: 'City tour Huế 3 điểm bằng xe riêng',
    description:
      'Tour Huế 1 ngày bằng xe riêng có tài xế: Đại Nội, chùa Thiên Mụ và lăng Khải Định. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin cho chúng tôi để đặt tour.',
  },
] as const;

/** The three Hue city tours in English. */
const HUE_CITY_TOUR_PATHS = [3, 4, 5].map((sites) => `/en/day-trips/hue-city-tour-${sites}-sites`);

test.describe('the SEO of the page of a tour on the seed @local', () => {
  for (const { path, lang, name, title, description } of HUE_CITY_TOUR) {
    test(`AC8 ${path} has <html lang="${lang}">, the title and meta description of its translation, one H1, and no noindex`, async ({
      request,
    }) => {
      const { status, html } = await htmlOf(request, path);
      const head = headOf(html);

      expect(status).toBe(200);
      expect(html).toMatch(new RegExp(`<html[^>]*\\slang="${lang}"`));
      expect(titlesOf(head)).toEqual([`${title} · ${BRAND}`]);
      expect(metaContents(head, 'description')).toEqual([description]);
      expect(headingsOf(html).filter(({ level }) => level === 1)).toEqual([
        { level: 1, text: name },
      ]);
      expect(`${titlesOf(head).join('')}${metaContents(head, 'description').join('')}`).not.toMatch(
        /undefined|http/,
      );
      expect(metaContents(head, 'robots').filter((content) => content.includes('noindex'))).toEqual(
        [],
      );
    });
  }

  test('AC8 the three Hue city tours have three titles, three meta descriptions and three H1s', async ({
    request,
  }) => {
    const pages = await Promise.all(
      HUE_CITY_TOUR_PATHS.map(async (path) => {
        const { html } = await htmlOf(request, path);
        const head = headOf(html);
        return {
          title: titlesOf(head)[0],
          description: metaContents(head, 'description')[0],
          h1: headingsOf(html).find(({ level }) => level === 1)?.text,
        };
      }),
    );

    for (const part of ['title', 'description', 'h1'] as const) {
      const values = pages.map((page) => page[part]);
      expect(values, part).not.toContain(undefined);
      expect(new Set(values).size, part).toBe(3);
    }
  });

  test('AC8 the headings go from H1 to H2 to H3 with no level left out, and each place of the itinerary is an H3', async ({
    request,
  }) => {
    const headings = headingsOf((await htmlOf(request, '/en/day-trips/hue-dmz-tour')).html);

    let level = 0;
    for (const heading of headings) {
      expect(heading.level, heading.text).toBeLessThanOrEqual(level + 1);
      level = heading.level;
    }
    const itineraryAt = headings.findIndex(({ text }) => text === 'Itinerary');
    expect(headings.slice(itineraryAt, itineraryAt + 4).map((heading) => heading.level)).toEqual([
      2, 3, 3, 2,
    ]);
  });

  test('AC8 the one JSON-LD has WebPage, BreadcrumbList, ImageObject and a Product with an Offer per car', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const url = `${origin}/vi/day-trips/hue-dmz-tour`;
    const { html } = await htmlOf(request, '/vi/day-trips/hue-dmz-tour');
    const graph = graphOf(html);
    const name = 'Tour DMZ từ Huế';
    const description =
      'Tour DMZ từ Huế bằng xe riêng: cầu Hiền Lương và địa đạo Vịnh Mốc, có đón tại khách sạn. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour.';

    expect(jsonLdScriptsOf(html)[0]).not.toContain('<');
    expect(graph.map((node) => node['@type'])).toEqual([
      'Organization',
      'WebSite',
      'WebPage',
      'BreadcrumbList',
      'ImageObject',
      'Product',
    ]);
    expect(nodeOf(graph, 'WebPage')).toMatchObject({
      '@id': `${url}#webpage`,
      url,
      name: 'Tour DMZ từ Huế bằng xe riêng',
      description,
      inLanguage: 'vi',
      primaryImageOfPage: { '@id': `${url}#primaryimage` },
    });
    expect(nodeOf(graph, 'BreadcrumbList')).toEqual({
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/vi` },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Tour trong ngày',
          item: `${origin}/vi/day-trips`,
        },
        { '@type': 'ListItem', position: 3, name, item: url },
      ],
    });
    const cover = `${origin}/media/${COVER_OF_DMZ_TOUR}.jpg`;
    expect(nodeOf(graph, 'ImageObject')).toMatchObject({ url: cover, width: 1280, height: 854 });
    expect(nodeOf(graph, 'Product')).toMatchObject({
      name,
      description,
      image: cover,
      brand: { '@type': 'Brand', name: BRAND },
      offers: [
        { '@type': 'Offer', price: '1750000', priceCurrency: 'VND', url },
        { '@type': 'Offer', price: '1950000', priceCurrency: 'VND', url },
      ],
    });
  });

  test('AC8 every @id the JSON-LD points at is in its graph, every URL is absolute, and it has no rating, review, FAQ or TouristTrip', async ({
    request,
  }) => {
    const graph = graphOf((await htmlOf(request, '/en/day-trips/hue-dmz-tour')).html);
    const ids = new Set(graph.map((node) => node['@id']));
    const json = JSON.stringify(graph);
    const references = (json.match(/\{"@id":"[^"]+"\}/g) ?? []).map(
      (reference) => (JSON.parse(reference) as { '@id': string })['@id'],
    );

    expect(references.length).toBeGreaterThan(0);
    for (const reference of references) expect(ids).toContain(reference);
    for (const [, value] of json.matchAll(/"(?:@id|url|item|image)":"([^"]+)"/g))
      expect(value, value).toMatch(/^https?:\/\//);
    expect(json).not.toMatch(/aggregateRating|"review"|FAQPage|TouristTrip/);
  });

  test('AC8 a tour with the price of one car has one Offer, at the VND price the page shows', async ({
    request,
  }) => {
    const { html } = await htmlOf(request, '/en/day-trips/da-nang-marble-mountains-tour');
    const offers = nodeOf(graphOf(html), 'Product')?.offers as { name: string; price: string }[];

    expect(offers.map((offer) => offer.name)).toEqual(['4-seat car']);
    expect(html).toContain(`${Number(offers[0]?.price).toLocaleString('en-US')}\u00a0VND`);
  });

  test('AC8 og:image is the cover of the tour with its name as the alt, and answers 200 with a JPEG', async ({
    request,
    baseURL,
  }) => {
    const head = headOf((await htmlOf(request, '/en/day-trips/hue-dmz-tour')).html);
    const image = `${originOf(baseURL)}/media/${COVER_OF_DMZ_TOUR}.jpg`;

    expect(metaContents(head, 'og:image')).toEqual([image]);
    expect(metaContents(head, 'og:image:width')).toEqual(['1280']);
    expect(metaContents(head, 'og:image:height')).toEqual(['854']);
    expect(metaContents(head, 'og:image:alt')).toEqual(['DMZ Tour from Hue']);
    const response = await request.get(image);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/jpeg');
  });

  test('AC8 a tour with no cover has the shared image of the language, with its alt, and no ImageObject', async ({
    request,
    baseURL,
  }) => {
    const { html } = await htmlOf(request, '/en/day-trips/hue-city-tour-5-sites');
    const head = headOf(html);
    const graph = graphOf(html);

    expect(metaContents(head, 'og:image')).toEqual([
      expect.stringMatching(new RegExp(`^${originOf(baseURL)}/en/opengraph-image`)),
    ]);
    expect(metaContents(head, 'og:image:alt')).toEqual([
      `${BRAND}: private car with driver across Central Vietnam`,
    ]);
    expect(nodeOf(graph, 'ImageObject')).toBeUndefined();
    expect(nodeOf(graph, 'Product')).not.toHaveProperty('image');
  });

  test('AC8 the cover has the name of the tour as its alt and is the one image with fetchpriority high; the others are lazy with an empty alt; all have a size', async ({
    request,
  }) => {
    const { html } = await htmlOf(request, '/en/day-trips/hue-dmz-tour');
    const images = tagsOf(html.slice(html.indexOf('<body')), 'img');

    expect(images.length).toBeGreaterThan(1);
    expect(images.filter((image) => image.fetchpriority === 'high')).toEqual([
      expect.objectContaining({ alt: 'DMZ Tour from Hue' }),
    ]);
    for (const image of images) {
      expect(image.width, image.src).toBeTruthy();
      expect(image.height, image.src).toBeTruthy();
      if (image.fetchpriority !== 'high') {
        expect(image.loading, image.src).toBe('lazy');
        expect(image.alt, image.src).toBe('');
      } else {
        expect(image.loading).not.toBe('lazy');
      }
    }
  });

  for (const path of [
    '/vi/day-trips/hoi-an-my-son-tour',
    '/en/day-trips/da-nang-ba-na-hills-tour',
    '/en/day-trips/no-such-tour',
    '/en/day-trips/Not_A_Slug',
  ]) {
    test(`AC8 ${path} answers 404 with noindex, the title of the 404 page, and no canonical, hreflang or WebPage`, async ({
      request,
    }) => {
      const { status, html } = await htmlOf(request, path);
      const head = headOf(html);
      const title = path.startsWith('/vi') ? 'Không tìm thấy trang' : 'Page not found';

      expect(status).toBe(404);
      expect(metaContents(head, 'robots')).toEqual(['noindex']);
      expect(titlesOf(head)).toEqual([`${title} · ${BRAND}`]);
      expect(linksOf(head)).toEqual({ canonical: [], hreflang: {} });
      expect(jsonLdScriptsOf(html).join('')).not.toMatch(/WebPage|Product/);
    });
  }

  /** The pages of tours of the sitemap, by URL. */
  async function tourUrlsOf(request: APIRequestContext) {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    const xml = await response.text();
    expect(xml).not.toContain('lastmod');
    return sitemapUrlsOf(xml).filter(({ loc }) => /\/day-trips\/[^/]+$/.test(loc));
  }

  test('AC9 the sitemap has each page of a tour in the languages of its published translations, each with its versions and x-default', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const urls = await tourUrlsOf(request);
    const versions = {
      en: `${origin}/en/day-trips/hue-city-tour-3-sites`,
      vi: `${origin}/vi/day-trips/hue-city-tour-3-diem`,
      ko: `${origin}/ko/day-trips/hue-city-tour-3-sites`,
      'zh-Hans': `${origin}/zh/day-trips/hue-city-tour-3-sites`,
      ja: `${origin}/ja/day-trips/hue-city-tour-3-sites`,
      fr: `${origin}/fr/day-trips/hue-city-tour-3-sites`,
    };

    for (const loc of Object.values(versions)) {
      expect(urls.filter((url) => url.loc === loc)).toEqual([
        { loc, links: { ...versions, 'x-default': versions.en } },
      ]);
    }
  });

  test('AC9 the sitemap has no hidden tour and no draft, in a URL or in a link', async ({
    request,
  }) => {
    const urls = await tourUrlsOf(request);
    const all = urls.flatMap(({ loc, links }) => [loc, ...Object.values(links)]);

    expect(all.filter((url) => url.includes('da-nang-ba-na-hills-tour'))).toEqual([]);
    expect(all.filter((url) => url.includes('/en/day-trips/hoi-an-my-son-tour'))).not.toEqual([]);
    expect(all.filter((url) => url.includes('/vi/day-trips/hoi-an-my-son-tour'))).toEqual([]);
  });

  test('AC9 every page of a tour in the sitemap answers 200, with its own URL as the canonical and no noindex', async ({
    request,
  }) => {
    test.slow();
    const urls = await tourUrlsOf(request);

    expect(urls.length).toBeGreaterThan(30);
    for (const { loc, links } of urls) {
      const { status, html } = await htmlOf(request, loc);
      const head = headOf(html);
      expect(status, loc).toBe(200);
      expect(linksOf(head), loc).toEqual({ canonical: [loc], hreflang: links });
      expect(metaContents(head, 'robots').join(), loc).not.toContain('noindex');
    }
  });
});

// A web of its own on a stub api, with a tour in the three languages of AC8, whose slug changed.
const PORTS = STUB_SITE_PORTS.dayTripPageSeo;
const WEB_URL = `http://localhost:${PORTS.web}`;

const SETTINGS = {
  brandName: BRAND,
  holidayTheme: 'default',
  contactChannels: { whatsapp: '15555550100' },
  updatedAt: '2026-12-22T10:00:00Z',
};

const SLUGS: Readonly<Record<string, string>> = {
  en: 'my-son-tour',
  ko: 'my-son-tour',
  fr: 'excursion-my-son',
};
const OLD_FRENCH_SLUG = 'tour-my-son';

/** The answer of the api: the tour at its current slug, also for the old one, and 404 in a language with no page. */
function mySonTour(locale: string, slug: string) {
  const current = SLUGS[locale];
  if (current === undefined) return null;
  if (slug !== current && !(locale === 'fr' && slug === OLD_FRENCH_SLUG)) return null;
  return {
    locale,
    vndPerUsd: 26_000,
    tour: {
      id: 'stub-tour-my-son',
      slug: current,
      name: `My Son (${locale})`,
      startPlace: { id: 'place-hoi-an', name: 'Hoi An' },
      durationMinutes: 300,
      prices: [{ vehicleType: 'seat-4', vnd: 700_000 }],
      coverImage: null,
      alternates: Object.entries(SLUGS).map(([language, own]) => ({ locale: language, slug: own })),
      nameEn: 'My Son (en)',
      seoTitle: `My Son title ${locale}`,
      seoDescription: `My Son description ${locale}`,
      intro: null,
      included: [],
      excluded: [],
      itinerary: [],
    },
  };
}

test.describe('AC8 and AC9 on a stub api with the indexing flag on @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: SETTINGS });
    api.setTourMode({ kind: 'answer', bodyOf: mySonTour });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS, { SITE_INDEXING: 'true' });
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  for (const { locale, ogLocale } of [
    { locale: 'en', ogLocale: 'en_US' },
    { locale: 'ko', ogLocale: 'ko_KR' },
    { locale: 'fr', ogLocale: 'fr_FR' },
  ]) {
    test(`AC8 the ${locale} page of a tour in en, ko and fr has its canonical, hreflang to the three by their slugs with x-default, and its Open Graph`, async ({
      request,
    }) => {
      const url = `${WEB_URL}/${locale}/day-trips/${SLUGS[locale]}`;
      const { status, html } = await htmlOf(request, url);
      const head = headOf(html);

      expect(status).toBe(200);
      expect(html).toMatch(new RegExp(`<html[^>]*\\slang="${locale}"`));
      expect(titlesOf(head)).toEqual([`My Son title ${locale} · ${BRAND}`]);
      expect(metaContents(head, 'description')).toEqual([`My Son description ${locale}`]);
      expect(linksOf(head)).toEqual({
        canonical: [url],
        hreflang: {
          en: `${WEB_URL}/en/day-trips/my-son-tour`,
          ko: `${WEB_URL}/ko/day-trips/my-son-tour`,
          fr: `${WEB_URL}/fr/day-trips/excursion-my-son`,
          'x-default': `${WEB_URL}/en/day-trips/my-son-tour`,
        },
      });
      expect(metaContents(head, 'og:title')).toEqual([`My Son title ${locale}`]);
      expect(metaContents(head, 'og:description')).toEqual([`My Son description ${locale}`]);
      expect(metaContents(head, 'og:url')).toEqual([url]);
      expect(metaContents(head, 'og:locale')).toEqual([ogLocale]);
      expect(metaContents(head, 'og:locale:alternate')).toEqual(
        ['en_US', 'ko_KR', 'fr_FR'].filter((other) => other !== ogLocale),
      );
    });
  }

  test('AC8 the page of a language with no published translation answers 404 with noindex', async ({
    request,
  }) => {
    const { status, html } = await htmlOf(request, `${WEB_URL}/vi/day-trips/my-son-tour`);

    expect(status).toBe(404);
    expect(metaContents(headOf(html), 'robots')).toEqual(['noindex']);
  });

  test('AC9 an old slug answers 308 to the page of the current slug in the same language', async ({
    request,
  }) => {
    const response = await request.get(`${WEB_URL}/fr/day-trips/${OLD_FRENCH_SLUG}`, {
      maxRedirects: 0,
    });

    expect(response.status()).toBe(308);
    expect(new URL(response.headers().location ?? '', WEB_URL).href).toBe(
      `${WEB_URL}/fr/day-trips/excursion-my-son`,
    );
  });
});
