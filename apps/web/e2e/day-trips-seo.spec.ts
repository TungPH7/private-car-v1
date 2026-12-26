import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { type APIRequestContext, expect, type Page } from '@playwright/test';

import { test } from './support/fixtures';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-104 (Story PCAR-109, Sub-task PCAR-111). The SEO of the list of day trips /{locale}/day-trips and its place
// in the sitemap (SEO section of the SPEC, USR-TRIP01 and Kiểm 1, 2 and 12): the title, meta description, one H1,
// canonical, hreflang and JSON-LD of the list (AC1); a language with no visible tour answers 200 with "No day trips yet"
// and the chat buttons, `noindex, follow`, and no place in the sitemap or in the hreflang of the other languages, until
// its first tour shows (AC2); the sitemap has the list in the languages with a visible tour, each with the xhtml:link of
// its versions (AC9); and 500 with noindex while the web has never read a list (NFR3). Read on the responses the server
// sends, before any script runs, as a crawler reads them.
//
// The tests on the seed are tagged @local: they need an api with the data of the dev profile (PCAR-110) and the indexing
// flag on, which the apps this machine starts have. The tests of AC2 and NFR3 run on a web of their own, on a stub api
// the test drives, with the indexing flag on.

type Attributes = Record<string, string>;
type JsonNode = Record<string, unknown>;
type SitemapUrl = { loc: string; links: Record<string, string> };

/** The strings of USR-TRIP01 in the SEO section of the SPEC, word for word. */
const DAY_TRIPS = {
  en: {
    title: 'Private day trips: Hue, Da Nang, Hoi An · Lantern Drivers',
    name: 'Private day trips: Hue, Da Nang, Hoi An',
    description:
      'Private day trips from Hue, Da Nang and Hoi An by car and driver. Fixed price per car in 4- or 7-seat cars, with itineraries. Message us to book your day tour.',
    home: 'Home',
    dayTrips: 'Day trips',
  },
  vi: {
    title: 'Tour trong ngày: Huế, Đà Nẵng, Hội An · Lantern Drivers',
    name: 'Tour trong ngày: Huế, Đà Nẵng, Hội An',
    description:
      'Tour riêng trong ngày từ Huế, Đà Nẵng và Hội An bằng xe có tài xế. Giá cố định theo xe 4 chỗ hoặc 7 chỗ, có lịch trình. Nhắn tin để đặt tour trong ngày.',
    home: 'Trang chủ',
    dayTrips: 'Tour trong ngày',
  },
} as const;

/** The languages of the seed with a visible tour: every language, as each has at least one published tour. */
const SEED_LANGUAGES = [
  { prefix: 'en', hreflang: 'en' },
  { prefix: 'vi', hreflang: 'vi' },
  { prefix: 'ko', hreflang: 'ko' },
  { prefix: 'zh', hreflang: 'zh-Hans' },
  { prefix: 'ja', hreflang: 'ja' },
  { prefix: 'fr', hreflang: 'fr' },
] as const;

function originOf(baseURL: string | undefined): string {
  if (!baseURL) throw new Error('baseURL is not set');
  return new URL(baseURL).origin;
}

/** The text of an attribute or of a title as the server wrote it, its HTML entities decoded. */
function decode(text: string): string {
  return text
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

/** The `<head>` of an HTML document, as the server sent it. */
function headOf(html: string): string {
  const end = html.indexOf('</head>');
  expect(end).toBeGreaterThan(-1);
  return html.slice(0, end);
}

/** The attributes of every `<tag …>` of the head, such as every `<meta>` or every `<link>`. */
function tagsOf(head: string, tag: 'meta' | 'link'): Attributes[] {
  return [...head.matchAll(new RegExp(`<${tag}\\s([^>]*?)/?>`, 'g'))].map(([, attributes]) =>
    Object.fromEntries(
      [...(attributes ?? '').matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [
        (name ?? '').toLowerCase(),
        decode(value ?? ''),
      ]),
    ),
  );
}

/** The content of each `<meta name|property="…">` of that key, in the order of the head. */
function metaContents(head: string, key: string): string[] {
  return tagsOf(head, 'meta')
    .filter((meta) => meta.property === key || meta.name === key)
    .map((meta) => meta.content ?? '');
}

/** The href of the canonical, and the hreflang links by hreflang. */
function linksOf(head: string): { canonical: string[]; hreflang: Record<string, string> } {
  const links = tagsOf(head, 'link');
  return {
    canonical: links.filter((link) => link.rel === 'canonical').map((link) => link.href ?? ''),
    hreflang: Object.fromEntries(
      links
        .filter((link) => link.rel === 'alternate' && link.hreflang)
        .map((link) => [link.hreflang ?? '', link.href ?? '']),
    ),
  };
}

/** The HTML of the response of a path, with its status. */
async function htmlOf(
  request: APIRequestContext,
  url: string,
): Promise<{ status: number; html: string }> {
  const response = await request.get(url);
  return { status: response.status(), html: await response.text() };
}

/** The body of every `<script type="application/ld+json">` of the document. */
function jsonLdScriptsOf(html: string): string[] {
  return [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
    ([, body]) => body ?? '',
  );
}

/** The `@graph` of the one JSON-LD of a document. */
function graphOf(html: string): JsonNode[] {
  const scripts = jsonLdScriptsOf(html);
  expect(scripts).toHaveLength(1);
  return (JSON.parse(scripts[0] ?? '{}') as { '@graph': JsonNode[] })['@graph'];
}

/** Every `<url>` of sitemap.xml: its `<loc>`, and its `xhtml:link` by hreflang. */
async function sitemapUrlsOf(
  request: APIRequestContext,
  url = '/sitemap.xml',
): Promise<SitemapUrl[]> {
  const response = await request.get(url);
  expect(response.status()).toBe(200);
  const xml = await response.text();
  return [...xml.matchAll(/<url>(.*?)<\/url>/gs)].map(([, body = '']) => ({
    loc: /<loc>([^<]+)<\/loc>/.exec(body)?.[1] ?? '',
    links: Object.fromEntries(
      [
        ...body.matchAll(
          /<xhtml:link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"\s*\/>/g,
        ),
      ].map(([, hreflang = '', href = '']) => [hreflang, href]),
    ),
  }));
}

test.describe('the SEO of the list of day trips on the seed @local', () => {
  for (const prefix of ['en', 'vi'] as const) {
    test(`AC1 /${prefix}/day-trips has the title, meta description and one H1 of the SPEC, and no noindex`, async ({
      request,
    }) => {
      const { status, html } = await htmlOf(request, `/${prefix}/day-trips`);
      const head = headOf(html);

      expect(status).toBe(200);
      expect(
        [...head.matchAll(/<title>([^<]*)<\/title>/g)].map(([, t]) => decode(t ?? '')),
      ).toEqual([DAY_TRIPS[prefix].title]);
      expect(metaContents(head, 'description')).toEqual([DAY_TRIPS[prefix].description]);
      expect(metaContents(head, 'og:title')).toEqual([DAY_TRIPS[prefix].name]);
      expect(metaContents(head, 'og:description')).toEqual([DAY_TRIPS[prefix].description]);
      expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(metaContents(head, 'robots').filter((content) => content.includes('noindex'))).toEqual(
        [],
      );
    });
  }

  test('AC1 /vi/day-trips has the canonical of itself and hreflang to the languages with a tour, x-default to /en', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const { canonical, hreflang } = linksOf(headOf((await htmlOf(request, '/vi/day-trips')).html));

    expect(canonical).toEqual([`${origin}/vi/day-trips`]);
    expect(hreflang).toEqual({
      ...Object.fromEntries(
        SEED_LANGUAGES.map(({ prefix, hreflang: tag }) => [tag, `${origin}/${prefix}/day-trips`]),
      ),
      'x-default': `${origin}/en/day-trips`,
    });
  });

  test('AC1 /en/day-trips has one JSON-LD: Organization, WebSite, CollectionPage and BreadcrumbList Home → Day trips', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const { html } = await htmlOf(request, '/en/day-trips');
    expect(jsonLdScriptsOf(html)[0]).not.toContain('<');
    const graph = graphOf(html);

    expect(graph.map((node) => node['@type'])).toEqual([
      'Organization',
      'WebSite',
      'CollectionPage',
      'BreadcrumbList',
    ]);
    expect(graph[2]).toMatchObject({
      '@id': `${origin}/en/day-trips#webpage`,
      url: `${origin}/en/day-trips`,
      name: DAY_TRIPS.en.name,
      description: DAY_TRIPS.en.description,
      inLanguage: 'en',
      breadcrumb: { '@id': `${origin}/en/day-trips#breadcrumb` },
    });
    expect(graph[3]).toEqual({
      '@type': 'BreadcrumbList',
      '@id': `${origin}/en/day-trips#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: DAY_TRIPS.en.home, item: `${origin}/en` },
        {
          '@type': 'ListItem',
          position: 2,
          name: DAY_TRIPS.en.dayTrips,
          item: `${origin}/en/day-trips`,
        },
      ],
    });
    expect(JSON.stringify(graph)).not.toMatch(/ItemList"|aggregateRating|"review"/);
  });

  test('AC1 the Vietnamese breadcrumb names its steps in Vietnamese', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const graph = graphOf((await htmlOf(request, '/vi/day-trips')).html);

    expect(graph.find((node) => node['@type'] === 'BreadcrumbList')).toMatchObject({
      itemListElement: [
        { position: 1, name: DAY_TRIPS.vi.home, item: `${origin}/vi` },
        { position: 2, name: DAY_TRIPS.vi.dayTrips, item: `${origin}/vi/day-trips` },
      ],
    });
  });

  test('AC9 the sitemap has the list of day trips in each language with a tour, each with its versions and x-default', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const lists = (await sitemapUrlsOf(request)).filter((url) => url.loc.endsWith('/day-trips'));
    const versions = {
      ...Object.fromEntries(
        SEED_LANGUAGES.map(({ prefix, hreflang }) => [hreflang, `${origin}/${prefix}/day-trips`]),
      ),
      'x-default': `${origin}/en/day-trips`,
    };

    expect(lists.map((url) => url.loc)).toEqual(
      SEED_LANGUAGES.map(({ prefix }) => `${origin}/${prefix}/day-trips`),
    );
    for (const url of lists) expect(url.links, url.loc).toEqual(versions);
  });

  test('AC9 every page of the list of day trips in the sitemap answers 200 with no noindex', async ({
    request,
  }) => {
    const lists = (await sitemapUrlsOf(request)).filter((url) => url.loc.endsWith('/day-trips'));

    for (const { loc } of lists) {
      const { status, html } = await htmlOf(request, new URL(loc).pathname);
      expect(status, loc).toBe(200);
      expect(metaContents(headOf(html), 'robots').join(), loc).not.toContain('noindex');
    }
  });
});

// A web of its own on a stub api, with the indexing flag on: the steps below run in order on the same server.
const PORTS = STUB_SITE_PORTS.dayTripsSeo;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** The configuration of the stub api: two chat channels. */
const SETTINGS = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { whatsapp: '15555550100', phone: '15555550102' },
  updatedAt: '2026-12-22T10:00:00Z',
};

/** Hue City Tour – 3 Sites, visible in each language of the test, by the English slug. */
function stubTour(inLocales: readonly string[]) {
  return {
    id: 'stub-tour-hue-city-tour-3-sites',
    slug: 'hue-city-tour-3-sites',
    name: 'Hue City Tour – 3 Sites',
    startPlace: { id: 'place-hue', name: 'Hue' },
    durationMinutes: 480,
    prices: [{ vehicleType: 'seat-4', vnd: 700_000 }],
    coverImage: null,
    alternates: inLocales.map((locale) => ({ locale, slug: 'hue-city-tour-3-sites' })),
  };
}

/** The answer of `GET /api/v1/tours?locale=` with the tour visible in these languages only. */
function toursIn(inLocales: readonly string[]) {
  return (locale: string) => ({
    locale,
    vndPerUsd: 26_000,
    localesWithTours: inLocales,
    tours: inLocales.includes(locale) ? [stubTour(inLocales)] : [],
  });
}

test.describe('AC2 and NFR3 on a stub api with the indexing flag on @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: SETTINGS });
    api.setRouteListMode({
      kind: 'answer',
      bodyOf: (locale) => ({ locale, vndPerUsd: 26_000, localesWithRoutes: [], routes: [] }),
    });
    api.setTourListMode({ kind: 'hang' });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS, { SITE_INDEXING: 'true' });
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** Calls the webhook of the web as the api does when a tour changes: the tag `routes`, with the secret. */
  async function revalidateRoutes(page: Page): Promise<void> {
    const webhook = await page.request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: ['routes'] },
    });
    expect(webhook.status()).toBe(200);
  }

  /** The robots meta tags of the response of a path, which must answer 200. */
  async function robotsOf(request: APIRequestContext, path: string): Promise<string[]> {
    const { status, html } = await htmlOf(request, `${WEB_URL}${path}`);
    expect(status, path).toBe(200);
    return metaContents(headOf(html), 'robots');
  }

  test('NFR3 answers 500 with noindex while the web has never read a list of day trips', async ({
    request,
  }) => {
    const { status, html } = await htmlOf(request, `${WEB_URL}/en/day-trips`);

    expect(status).toBe(500);
    expect(html).toMatch(/<meta name="robots" content="[^"]*noindex/);
  });

  test('NFR3 while the web has never read a list of day trips, the home page answers 200 with no column "Popular day trips"', async ({
    page,
  }) => {
    const response = await page.goto(`${WEB_URL}/en`);

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('contentinfo')).toBeVisible();
    // The column "Help" is the only one left (AC4 of PCAR-152).
    await expect(page.getByRole('contentinfo').getByRole('navigation')).toHaveCount(1);
    await expect(page.getByRole('contentinfo').getByText('Popular day trips')).toHaveCount(0);
  });

  test('AC2 with no visible tour in the language, the page answers 200 with "No day trips yet" and the chat buttons', async ({
    page,
  }) => {
    // The tour shows in French only: /en and /ko have none.
    api?.setTourListMode({ kind: 'answer', bodyOf: toursIn(['fr']) });
    await revalidateRoutes(page);

    await expect
      .poll(
        async () => {
          const response = await page.goto(`${WEB_URL}/en/day-trips`);
          return response?.status() === 200 && (await page.getByText('No day trips yet').count());
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toBe(1);

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 2, name: 'No day trips yet' })).toBeVisible();
    await expect(
      main.getByText('Day trips are coming soon. Message us with where you want to go.'),
    ).toBeVisible();
    const buttons = await main
      .getByRole('link')
      .evaluateAll((links) => links.map((link) => [link.textContent, link.getAttribute('href')]));
    expect(buttons).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Call', 'tel:+15555550102'],
    ]);
    await expect(main.getByRole('region', { name: "Can't find your day trip?" })).toHaveCount(0);
    await expect(
      main.getByRole('list', { name: 'Private day trips in Central Vietnam' }),
    ).toHaveCount(0);
  });

  test('AC2 a language with no visible tour has no column "Popular day trips" in the footer, and a language with one has it', async ({
    page,
  }) => {
    for (const path of ['/en/day-trips', '/en']) {
      await page.goto(`${WEB_URL}${path}`);
      const footer = page.getByRole('contentinfo');
      await expect(footer).toBeVisible();
      // The column "Help" is the only one left (AC4 of PCAR-152).
      await expect(footer.getByRole('navigation')).toHaveCount(1);
      await expect(footer.getByText('Popular day trips')).toHaveCount(0);
    }

    await page.goto(`${WEB_URL}/fr`);
    const column = page
      .getByRole('contentinfo')
      .getByRole('navigation', { name: 'Excursions populaires' });
    await expect(column.getByRole('link')).toHaveCount(1);
    // With no visible route, the place of "Popular routes" stays empty: this column keeps its own.
    await expect(column).toHaveCSS('grid-column-start', '3');
  });

  test('AC2 a language with no visible tour answers 200 with noindex, follow, and no canonical or hreflang', async ({
    request,
  }) => {
    expect(await robotsOf(request, '/ko/day-trips')).toEqual(['noindex, follow']);
    const head = headOf((await htmlOf(request, `${WEB_URL}/ko/day-trips`)).html);
    const { canonical, hreflang } = linksOf(head);
    expect(canonical).toEqual([]);
    expect(hreflang).toEqual({});
  });

  test('AC2 a language with no visible tour has no CollectionPage in its JSON-LD', async ({
    request,
  }) => {
    const graph = graphOf((await htmlOf(request, `${WEB_URL}/ko/day-trips`)).html);

    expect(graph.map((node) => node['@type'])).toEqual(['Organization', 'WebSite']);
  });

  test('AC2 a language with a visible tour has no noindex on the indexed host', async ({
    request,
  }) => {
    expect(await robotsOf(request, '/fr/day-trips')).toEqual([]);
  });

  test('AC2 the list of a language with no visible tour is not in the hreflang or og:locale:alternate of the others', async ({
    page,
    request,
  }) => {
    api?.setTourListMode({ kind: 'answer', bodyOf: toursIn(['en', 'fr']) });
    await revalidateRoutes(page);
    await expect
      .poll(async () => (await robotsOf(request, '/en/day-trips')).join(), {
        timeout: 30_000,
        intervals: [1_000],
      })
      .toBe('');

    const head = headOf((await htmlOf(request, `${WEB_URL}/fr/day-trips`)).html);
    expect(linksOf(head).hreflang).toEqual({
      en: `${WEB_URL}/en/day-trips`,
      fr: `${WEB_URL}/fr/day-trips`,
      'x-default': `${WEB_URL}/en/day-trips`,
    });
    expect(metaContents(head, 'og:locale')).toEqual(['fr_FR']);
    expect(metaContents(head, 'og:locale:alternate')).toEqual(['en_US']);
  });

  test('AC2 the list of a language with no visible tour is not in the sitemap', async ({
    request,
  }) => {
    const urls = await sitemapUrlsOf(request, `${WEB_URL}/sitemap.xml`);
    const all = urls.flatMap((url) => [url.loc, ...Object.values(url.links)]);

    expect(urls.filter((url) => url.loc.endsWith('/day-trips')).map((url) => url.loc)).toEqual([
      `${WEB_URL}/en/day-trips`,
      `${WEB_URL}/fr/day-trips`,
    ]);
    expect(all.filter((url) => url.startsWith(`${WEB_URL}/ko/day-trips`))).toEqual([]);
  });

  test('AC2 when the first tour of a language shows, within 30 seconds its list is indexed and in the sitemap and hreflang', async ({
    page,
    request,
  }) => {
    api?.setTourListMode({ kind: 'answer', bodyOf: toursIn(['en', 'ko', 'fr']) });
    await revalidateRoutes(page);

    await expect
      .poll(async () => (await robotsOf(request, '/ko/day-trips')).join(), {
        timeout: 30_000,
        intervals: [1_000],
      })
      .toBe('');
    const { canonical, hreflang } = linksOf(
      headOf((await htmlOf(request, `${WEB_URL}/en/day-trips`)).html),
    );
    expect(canonical).toEqual([`${WEB_URL}/en/day-trips`]);
    expect(hreflang).toEqual({
      en: `${WEB_URL}/en/day-trips`,
      ko: `${WEB_URL}/ko/day-trips`,
      fr: `${WEB_URL}/fr/day-trips`,
      'x-default': `${WEB_URL}/en/day-trips`,
    });
    const urls = await sitemapUrlsOf(request, `${WEB_URL}/sitemap.xml`);
    expect(urls.filter((url) => url.loc.endsWith('/day-trips')).map((url) => url.loc)).toEqual([
      `${WEB_URL}/en/day-trips`,
      `${WEB_URL}/ko/day-trips`,
      `${WEB_URL}/fr/day-trips`,
    ]);
  });
});
