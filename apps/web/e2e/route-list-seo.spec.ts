import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { type APIRequestContext, expect } from '@playwright/test';

import { test } from './support/fixtures';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_SITE_PORTS,
  STUB_REVALIDATE_SECRET,
} from './support/stub-site';

// Epic PCAR-52 (Story PCAR-72). The SEO of the route list /{locale}/routes and the sitemap (SEO section of the SPEC,
// "Chung cho các trang của Epic này", USR-ROUT01 and Kiểm 1, 2 and 10): the title, meta description, canonical,
// hreflang and JSON-LD of the list; `noindex, follow` and no place in the sitemap or in the hreflang of the other
// languages for a language with no visible route, until its first route shows (AC14); and the sitemap of the route
// lists and the route pages, each with the xhtml:link of its versions in the sitemap (AC29). Read on the responses the
// server sends, before any script runs, as a crawler reads them.
//
// The tests on the seed are tagged @local: they need an api with the data of the dev profile (PCAR-61) and the indexing
// flag on, which the apps this machine starts have. The tests of AC14 run on a web of their own, on a stub api the test
// drives, with the indexing flag on.

type Attributes = Record<string, string>;
type JsonNode = Record<string, unknown>;
type SitemapUrl = { loc: string; links: Record<string, string> };

/** The six languages: URL prefix and hreflang (SEO section of the SPEC of PCAR-8). */
const LANGUAGES = [
  { prefix: 'en', hreflang: 'en' },
  { prefix: 'vi', hreflang: 'vi' },
  { prefix: 'ko', hreflang: 'ko' },
  { prefix: 'zh', hreflang: 'zh-Hans' },
  { prefix: 'ja', hreflang: 'ja' },
  { prefix: 'fr', hreflang: 'fr' },
] as const;

/** The strings of USR-ROUT01 in the SEO section of the SPEC, word for word. */
const ROUTE_LIST = {
  en: {
    title: 'Private car routes: Da Nang, Hoi An, Hue · Lantern Drivers',
    name: 'Private car routes: Da Nang, Hoi An, Hue',
    description:
      'Fixed price per car on every route between Da Nang, Hoi An and Hue, in 4- or 7-seat cars. See prices in VND and USD, then message us to book your ride.',
    home: 'Home',
    routes: 'Routes',
  },
  vi: {
    title: 'Tuyến xe riêng: Đà Nẵng, Hội An, Huế · Lantern Drivers',
    name: 'Tuyến xe riêng: Đà Nẵng, Hội An, Huế',
    description:
      'Giá cố định theo xe cho xe riêng 4 chỗ và 7 chỗ giữa Đà Nẵng, Hội An và Huế, có đón sân bay. Xem giá VND kèm USD của từng tuyến rồi nhắn tin để đặt xe.',
    home: 'Trang chủ',
    routes: 'Tuyến xe',
  },
} as const;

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

test.describe('the SEO of the route list on the seed @local', () => {
  for (const prefix of ['en', 'vi'] as const) {
    test(`AC14 /${prefix}/routes has the title, meta description and one H1 of the SPEC, and no noindex`, async ({
      request,
    }) => {
      const { status, html } = await htmlOf(request, `/${prefix}/routes`);
      const head = headOf(html);

      expect(status).toBe(200);
      expect(
        [...head.matchAll(/<title>([^<]*)<\/title>/g)].map(([, t]) => decode(t ?? '')),
      ).toEqual([ROUTE_LIST[prefix].title]);
      expect(metaContents(head, 'description')).toEqual([ROUTE_LIST[prefix].description]);
      expect(metaContents(head, 'og:title')).toEqual([ROUTE_LIST[prefix].name]);
      expect(metaContents(head, 'og:description')).toEqual([ROUTE_LIST[prefix].description]);
      expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(metaContents(head, 'robots').filter((content) => content.includes('noindex'))).toEqual(
        [],
      );
    });
  }

  test('AC14 /vi/routes has the canonical of itself and hreflang to the six languages with a route, x-default to /en', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const { canonical, hreflang } = linksOf(headOf((await htmlOf(request, '/vi/routes')).html));

    expect(canonical).toEqual([`${origin}/vi/routes`]);
    expect(hreflang).toEqual({
      ...Object.fromEntries(
        LANGUAGES.map(({ prefix, hreflang: tag }) => [tag, `${origin}/${prefix}/routes`]),
      ),
      'x-default': `${origin}/en/routes`,
    });
  });

  test('AC14 /en/routes has one JSON-LD: Organization, WebSite, CollectionPage and BreadcrumbList Home → Routes', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const scripts = jsonLdScriptsOf((await htmlOf(request, '/en/routes')).html);
    expect(scripts).toHaveLength(1);
    expect(scripts[0]).not.toContain('<');
    const graph = (JSON.parse(scripts[0] ?? '{}') as { '@graph': JsonNode[] })['@graph'];

    expect(graph.map((node) => node['@type'])).toEqual([
      'Organization',
      'WebSite',
      'CollectionPage',
      'BreadcrumbList',
    ]);
    expect(graph[2]).toMatchObject({
      '@id': `${origin}/en/routes#webpage`,
      url: `${origin}/en/routes`,
      name: ROUTE_LIST.en.name,
      description: ROUTE_LIST.en.description,
      inLanguage: 'en',
      breadcrumb: { '@id': `${origin}/en/routes#breadcrumb` },
    });
    expect(graph[3]).toEqual({
      '@type': 'BreadcrumbList',
      '@id': `${origin}/en/routes#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: ROUTE_LIST.en.home, item: `${origin}/en` },
        {
          '@type': 'ListItem',
          position: 2,
          name: ROUTE_LIST.en.routes,
          item: `${origin}/en/routes`,
        },
      ],
    });
    expect(JSON.stringify(graph)).not.toMatch(/ItemList"|aggregateRating|"review"/);
  });

  test('AC14 the Vietnamese breadcrumb names its steps in Vietnamese', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const [script] = jsonLdScriptsOf((await htmlOf(request, '/vi/routes')).html);
    const graph = (JSON.parse(script ?? '{}') as { '@graph': JsonNode[] })['@graph'];

    expect(graph.find((node) => node['@type'] === 'BreadcrumbList')).toMatchObject({
      itemListElement: [
        { position: 1, name: ROUTE_LIST.vi.home, item: `${origin}/vi` },
        { position: 2, name: ROUTE_LIST.vi.routes, item: `${origin}/vi/routes` },
      ],
    });
  });

  test('AC29 the sitemap has the route list in the six languages, each with its six versions and x-default', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const lists = (await sitemapUrlsOf(request)).filter((url) => url.loc.endsWith('/routes'));
    const versions = {
      ...Object.fromEntries(
        LANGUAGES.map(({ prefix, hreflang }) => [hreflang, `${origin}/${prefix}/routes`]),
      ),
      'x-default': `${origin}/en/routes`,
    };

    expect(lists.map((url) => url.loc)).toEqual(
      LANGUAGES.map(({ prefix }) => `${origin}/${prefix}/routes`),
    );
    for (const url of lists) expect(url.links, url.loc).toEqual(versions);
  });

  test('AC29 the sitemap has Hoi An → Hue in en, ko and fr only, with those versions and x-default', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const urls = await sitemapUrlsOf(request);
    const hoiAnToHue = {
      en: `${origin}/en/routes/hoi-an-to-hue`,
      ko: `${origin}/ko/routes/hoi-an-to-hue`,
      fr: `${origin}/fr/routes/hoi-an-a-hue`,
      'x-default': `${origin}/en/routes/hoi-an-to-hue`,
    };

    expect(urls.find((url) => url.loc === hoiAnToHue.en)?.links).toEqual(hoiAnToHue);
    // No published vi translation, and only a draft in zh (seed of PCAR-61).
    expect(urls.map((url) => url.loc)).not.toContain(`${origin}/zh/routes/hoi-an-to-hue`);
    expect(urls.filter((url) => url.loc.startsWith(`${origin}/vi/routes/hoi-an`))).toEqual([
      expect.objectContaining({ loc: `${origin}/vi/routes/hoi-an-di-da-nang` }),
    ]);
  });

  test('AC29 the sitemap has no hidden route and no old slug', async ({ request }) => {
    const all = (await sitemapUrlsOf(request)).flatMap((url) => [
      url.loc,
      ...Object.values(url.links),
    ]);

    // Huế → Đà Nẵng is hidden; danang-to-hoi-an is the old en slug of Đà Nẵng → Hội An.
    expect(all.filter((url) => /\/routes\/hue-(to|di|a)-da-nang$/.test(url))).toEqual([]);
    expect(all.filter((url) => url.endsWith('/routes/danang-to-hoi-an'))).toEqual([]);
  });

  test('AC29 every xhtml:link of a route page is a URL of the sitemap, and every route page lists itself', async ({
    request,
  }) => {
    const urls = await sitemapUrlsOf(request);
    const locs = new Set(urls.map((url) => url.loc));

    for (const url of urls.filter((entry) => entry.loc.includes('/routes/'))) {
      expect(Object.values(url.links), url.loc).toContain(url.loc);
      for (const link of Object.values(url.links))
        expect(locs, `${url.loc} → ${link}`).toContain(link);
    }
  });
});

// A web of its own on a stub api, with the indexing flag on: the steps below run in order on the same server.
const PORTS = STUB_SITE_PORTS.routeListSeo;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** The configuration of the stub api. */
const SETTINGS = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { whatsapp: '15555550100' },
  updatedAt: '2026-12-16T10:00:00Z',
};

/** Hue → Hoi An, visible in each language of the test, by the English slug. */
function stubRoute(inLocales: readonly string[]) {
  return {
    id: 'stub-route-hue-to-hoi-an',
    slug: 'hue-to-hoi-an',
    name: 'Hue to Hoi An',
    origin: { id: 'place-hue', name: 'Hue', nameEn: 'Hue', isAirport: false },
    destination: { id: 'place-hoi-an', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false },
    distanceKm: 120,
    durationMinutes: 180,
    prices: [{ vehicleType: 'seat-4', vnd: 1_200_000 }],
    coverImage: null,
    alternates: inLocales.map((locale) => ({ locale, slug: 'hue-to-hoi-an' })),
  };
}

/** The answer of `GET /api/v1/routes?locale=` with the route visible in these languages only. */
function routesIn(inLocales: readonly string[]) {
  return (locale: string) => ({
    locale,
    vndPerUsd: 26_000,
    localesWithRoutes: inLocales,
    routes: inLocales.includes(locale) ? [stubRoute(inLocales)] : [],
  });
}

test.describe('AC14 on a stub api with the indexing flag on @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: SETTINGS });
    api.setRouteListMode({ kind: 'answer', bodyOf: routesIn(['en', 'fr']) });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS, { SITE_INDEXING: 'true' });
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** The robots meta tags of the response of a path, which must answer 200. */
  async function robotsOf(request: APIRequestContext, path: string): Promise<string[]> {
    const { status, html } = await htmlOf(request, `${WEB_URL}${path}`);
    expect(status, path).toBe(200);
    return metaContents(headOf(html), 'robots');
  }

  test('AC14 a language with no visible route answers 200 with noindex, follow, and no canonical or hreflang', async ({
    request,
  }) => {
    expect(await robotsOf(request, '/ko/routes')).toEqual(['noindex, follow']);
    const { canonical, hreflang } = linksOf(
      headOf((await htmlOf(request, `${WEB_URL}/ko/routes`)).html),
    );
    expect(canonical).toEqual([]);
    expect(hreflang).toEqual({});
  });

  test('AC14 a language with a visible route has no noindex on the indexed host', async ({
    request,
  }) => {
    expect(await robotsOf(request, '/en/routes')).toEqual([]);
  });

  test('AC14 the list of a language with no visible route is not in the hreflang or og:locale:alternate of the others', async ({
    request,
  }) => {
    const head = headOf((await htmlOf(request, `${WEB_URL}/fr/routes`)).html);

    expect(linksOf(head).hreflang).toEqual({
      en: `${WEB_URL}/en/routes`,
      fr: `${WEB_URL}/fr/routes`,
      'x-default': `${WEB_URL}/en/routes`,
    });
    expect(metaContents(head, 'og:locale')).toEqual(['fr_FR']);
    expect(metaContents(head, 'og:locale:alternate')).toEqual(['en_US']);
  });

  test('AC14 the list of a language with no visible route is not in the sitemap', async ({
    request,
  }) => {
    const urls = await sitemapUrlsOf(request, `${WEB_URL}/sitemap.xml`);
    const all = urls.flatMap((url) => [url.loc, ...Object.values(url.links)]);

    expect(urls.filter((url) => url.loc.endsWith('/routes')).map((url) => url.loc)).toEqual([
      `${WEB_URL}/en/routes`,
      `${WEB_URL}/fr/routes`,
    ]);
    expect(all.filter((url) => url.startsWith(`${WEB_URL}/ko/routes`))).toEqual([]);
  });

  test('AC14 within 30 seconds of the first route in Korean, its list loses noindex and joins the sitemap and hreflang', async ({
    request,
  }) => {
    api?.setRouteListMode({ kind: 'answer', bodyOf: routesIn(['en', 'ko', 'fr']) });
    const webhook = await request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: ['routes'] },
    });
    expect(webhook.status()).toBe(200);

    await expect
      .poll(async () => robotsOf(request, '/ko/routes'), { timeout: 30_000, intervals: [1_000] })
      .toEqual([]);
    const urls = await sitemapUrlsOf(request, `${WEB_URL}/sitemap.xml`);
    expect(urls.map((url) => url.loc)).toContain(`${WEB_URL}/ko/routes`);
    expect(urls.map((url) => url.loc)).toContain(`${WEB_URL}/ko/routes/hue-to-hoi-an`);
    const head = headOf((await htmlOf(request, `${WEB_URL}/en/routes`)).html);
    expect(linksOf(head).hreflang.ko).toBe(`${WEB_URL}/ko/routes`);
    expect(metaContents(head, 'og:locale:alternate')).toEqual(['ko_KR', 'fr_FR']);
  });
});
