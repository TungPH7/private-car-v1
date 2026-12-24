import { type APIRequestContext, expect } from '@playwright/test';

import { test } from './support/fixtures';

// Epic PCAR-52 (Story PCAR-73). The SEO of a route page /{locale}/routes/{slug} (SEO section of the SPEC, "Chung cho các
// trang của Epic này", USR-ROUT02 and Kiểm 3–9): `<html lang>`, the title and meta description of the translation, the
// canonical of the page itself and hreflang to its published translations by their own slugs (AC26); the Open Graph
// with the cover of the route, or the shared image of the language when it has none; the one JSON-LD with WebPage,
// BreadcrumbList, ImageObject and Product with one Offer per car at the VND price of the page (AC26, AC31); the 404
// page with noindex and no canonical or hreflang (AC27); and the 308 of an old slug (AC30, the part of the web). Read
// on the responses the server sends, before any script runs, as a crawler reads them.
//
// Tagged @local: they need an api with the data of the dev profile (PCAR-61), which the apps this machine starts have.
// In the seed, Hội An → Huế is published in en, ko and fr only (a draft in zh, none in vi or ja), with a cover and the
// prices 1,300,000 VND and 1,600,000 VND; Đà Nẵng → Huế has no cover and only the price of a 4-seat car; Đà Nẵng → Hội An is
// published in the six languages, and its old en slug danang-to-hoi-an leads to it.

type Attributes = Record<string, string>;
type JsonNode = Record<string, unknown>;

const BRAND = 'Lantern Drivers';
const HOI_AN_TO_HUE_COVER = '5eed0000000000000000000000000007';

/** Hội An → Huế in the three languages of AC26, as the seed of PCAR-61 writes it. */
const HOI_AN_TO_HUE = [
  {
    prefix: 'en',
    lang: 'en',
    ogLocale: 'en_US',
    slug: 'hoi-an-to-hue',
    name: 'Hoi An to Hue private car',
    title: 'Hoi An to Hue Private Car with Driver',
    description:
      'Hoi An to Hue by private car over the Hai Van Pass: about 3 hours, 125 km. Fixed price per car, 4- or 7-seat. Message us to book your ride today.',
    coverAlt: 'Private car route from Hoi An to Hue',
    home: 'Home',
    routes: 'Routes',
    offers: [
      { name: '4-seat car', description: 'Price per car. Fits up to 3 passengers.' },
      { name: '7-seat car', description: 'Price per car. Fits up to 6 passengers.' },
    ],
  },
  {
    prefix: 'ko',
    lang: 'ko',
    ogLocale: 'ko_KR',
    slug: 'hoi-an-to-hue',
    name: '호이안에서 후에까지 단독 차량',
    title: '호이안 후에 단독 차량, 기사 포함',
    description:
      '호이안에서 하이반 고개를 넘어 후에까지 단독 차량으로 약 3시간, 125km. 4인승·7인승 차량당 고정 요금. 지금 메시지로 예약하세요.',
    coverAlt: '호이안에서 후에까지 단독 차량 노선',
    home: '홈',
    routes: '노선',
    offers: [
      { name: '4인승 차량', description: '차량당 요금. 최대 3명 탑승.' },
      { name: '7인승 차량', description: '차량당 요금. 최대 6명 탑승.' },
    ],
  },
  {
    prefix: 'fr',
    lang: 'fr',
    ogLocale: 'fr_FR',
    slug: 'hoi-an-a-hue',
    name: 'Voiture privée de Hoi An à Hué',
    title: 'Transfert privé de Hoi An à Hué',
    description:
      'De Hoi An à Hué en voiture privée par le col de Hai Van : environ 3 heures, 125 km. Prix fixe par voiture, 4 ou 7 places. Écrivez-nous pour réserver.',
    coverAlt: 'Trajet en voiture privée de Hoi An à Hué',
    home: 'Accueil',
    routes: 'Trajets',
    offers: [
      { name: 'Voiture de 4 places', description: 'Prix par voiture. Jusqu’à 3 passagers.' },
      { name: 'Voiture de 7 places', description: 'Prix par voiture. Jusqu’à 6 passagers.' },
    ],
  },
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

/** The attributes of every `<tag …>` of a piece of HTML, such as every `<meta>`, `<link>` or `<img>`. */
function tagsOf(html: string, tag: 'meta' | 'link' | 'img'): Attributes[] {
  return [...html.matchAll(new RegExp(`<${tag}\\s([^>]*?)/?>`, 'g'))].map(([, attributes]) =>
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

/** The titles of the head. */
function titlesOf(head: string): string[] {
  return [...head.matchAll(/<title>([^<]*)<\/title>/g)].map(([, title]) => decode(title ?? ''));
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
  path: string,
): Promise<{ status: number; html: string }> {
  const response = await request.get(path, { maxRedirects: 0 });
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

function nodeOf(graph: JsonNode[], type: string): JsonNode | undefined {
  return graph.find((node) => node['@type'] === type);
}

/** The text of the H1s of a document, as the server wrote them. */
function h1sOf(html: string): string[] {
  return [...html.matchAll(/<h1[\s>][^]*?<\/h1>/g)].map(([h1]) =>
    decode(h1.replace(/<[^>]+>/g, '')).trim(),
  );
}

test.describe('the SEO of a route page on the seed @local', () => {
  for (const version of HOI_AN_TO_HUE) {
    const path = `/${version.prefix}/routes/${version.slug}`;

    test(`AC26 ${path} has <html lang="${version.lang}">, the title and meta description of its translation, and one H1`, async ({
      request,
    }) => {
      const { status, html } = await htmlOf(request, path);
      const head = headOf(html);

      expect(status).toBe(200);
      expect(html).toMatch(new RegExp(`<html[^>]*\\slang="${version.lang}"`));
      expect(titlesOf(head)).toEqual([`${version.title} · ${BRAND}`]);
      expect(metaContents(head, 'description')).toEqual([version.description]);
      expect(h1sOf(html)).toEqual([version.name]);
      expect(`${titlesOf(head).join('')}${metaContents(head, 'description').join('')}`).not.toMatch(
        /undefined|http/,
      );
      expect(metaContents(head, 'robots').filter((content) => content.includes('noindex'))).toEqual(
        [],
      );
    });

    test(`AC26 ${path} has the canonical of itself and hreflang to en, ko and fr by their slugs, x-default to /en`, async ({
      request,
      baseURL,
    }) => {
      const origin = originOf(baseURL);
      const { canonical, hreflang } = linksOf(headOf((await htmlOf(request, path)).html));

      expect(canonical).toEqual([`${origin}${path}`]);
      expect(hreflang).toEqual({
        en: `${origin}/en/routes/hoi-an-to-hue`,
        ko: `${origin}/ko/routes/hoi-an-to-hue`,
        fr: `${origin}/fr/routes/hoi-an-a-hue`,
        'x-default': `${origin}/en/routes/hoi-an-to-hue`,
      });
    });

    test(`AC26 ${path} has the Open Graph of its translation, with the cover of the route and its alt, and only the other translations as og:locale:alternate`, async ({
      request,
      baseURL,
    }) => {
      const origin = originOf(baseURL);
      const head = headOf((await htmlOf(request, path)).html);

      expect(metaContents(head, 'og:title')).toEqual([version.title]);
      expect(metaContents(head, 'og:description')).toEqual([version.description]);
      expect(metaContents(head, 'og:url')).toEqual([`${origin}${path}`]);
      expect(metaContents(head, 'og:type')).toEqual(['website']);
      expect(metaContents(head, 'og:locale')).toEqual([version.ogLocale]);
      // The languages of its hreflang, minus its own: never vi, zh or ja, in which this route answers 404.
      expect(metaContents(head, 'og:locale:alternate')).toEqual(
        HOI_AN_TO_HUE.map(({ ogLocale }) => ogLocale).filter((other) => other !== version.ogLocale),
      );
      expect(metaContents(head, 'og:image')).toEqual([
        `${origin}/media/${HOI_AN_TO_HUE_COVER}.jpg`,
      ]);
      expect(metaContents(head, 'og:image:width')).toEqual(['1280']);
      expect(metaContents(head, 'og:image:height')).toEqual(['854']);
      expect(metaContents(head, 'og:image:alt')).toEqual([version.coverAlt]);
    });

    test(`AC26 AC31 ${path} has one JSON-LD: WebPage, BreadcrumbList, ImageObject and Product with an Offer per car`, async ({
      request,
      baseURL,
    }) => {
      const origin = originOf(baseURL);
      const url = `${origin}${path}`;
      const { html } = await htmlOf(request, path);
      const [script] = jsonLdScriptsOf(html);
      const graph = graphOf(html);

      expect(script).not.toContain('<');
      expect(graph.map((node) => node['@type'])).toEqual([
        'Organization',
        'WebSite',
        'WebPage',
        'BreadcrumbList',
        'ImageObject',
        'Product',
      ]);
      expect(nodeOf(graph, 'WebPage')).toEqual({
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: version.title,
        description: version.description,
        inLanguage: version.lang,
        isPartOf: { '@id': `${origin}/#website` },
        breadcrumb: { '@id': `${url}#breadcrumb` },
        mainEntity: { '@id': `${url}#product` },
        primaryImageOfPage: { '@id': `${url}#primaryimage` },
      });
      expect(nodeOf(graph, 'BreadcrumbList')).toEqual({
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: version.home,
            item: `${origin}/${version.prefix}`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: version.routes,
            item: `${origin}/${version.prefix}/routes`,
          },
          { '@type': 'ListItem', position: 3, name: version.name, item: url },
        ],
      });
      expect(nodeOf(graph, 'ImageObject')).toEqual({
        '@type': 'ImageObject',
        '@id': `${url}#primaryimage`,
        url: `${origin}/media/${HOI_AN_TO_HUE_COVER}.jpg`,
        width: 1280,
        height: 854,
      });
      expect(nodeOf(graph, 'Product')).toEqual({
        '@type': 'Product',
        '@id': `${url}#product`,
        name: version.name,
        description: version.description,
        image: `${origin}/media/${HOI_AN_TO_HUE_COVER}.jpg`,
        brand: { '@type': 'Brand', name: BRAND },
        offers: [
          {
            '@type': 'Offer',
            ...version.offers[0],
            price: '1300000',
            priceCurrency: 'VND',
            url,
            seller: { '@id': `${origin}/#organization` },
          },
          {
            '@type': 'Offer',
            ...version.offers[1],
            price: '1600000',
            priceCurrency: 'VND',
            url,
            seller: { '@id': `${origin}/#organization` },
          },
        ],
      });
    });
  }

  test('AC26 every @id the JSON-LD points at is in its graph, every URL is absolute, and it has no rating, review or FAQ', async ({
    request,
  }) => {
    const graph = graphOf((await htmlOf(request, '/en/routes/hoi-an-to-hue')).html);
    const ids = new Set(graph.map((node) => node['@id']));
    const json = JSON.stringify(graph);
    const references = (json.match(/\{"@id":"[^"]+"\}/g) ?? []).map(
      (reference) => (JSON.parse(reference) as { '@id': string })['@id'],
    );

    expect(references.length).toBeGreaterThan(0);
    for (const reference of references) expect(ids).toContain(reference);
    for (const [, value] of json.matchAll(/"(?:@id|url|item|image)":"([^"]+)"/g))
      expect(value, value).toMatch(/^https?:\/\//);
    expect(json).not.toMatch(/aggregateRating|"review"|FAQPage|availability/);
  });

  test('AC26 hreflang lists each of the six versions of Da Nang → Hoi An by its own slug, Chinese as zh-Hans', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const { hreflang } = linksOf(
      headOf((await htmlOf(request, '/zh/routes/da-nang-to-hoi-an')).html),
    );

    expect(hreflang).toEqual({
      en: `${origin}/en/routes/da-nang-to-hoi-an`,
      vi: `${origin}/vi/routes/da-nang-di-hoi-an`,
      ko: `${origin}/ko/routes/da-nang-to-hoi-an`,
      'zh-Hans': `${origin}/zh/routes/da-nang-to-hoi-an`,
      ja: `${origin}/ja/routes/da-nang-to-hoi-an`,
      fr: `${origin}/fr/routes/da-nang-a-hoi-an`,
      'x-default': `${origin}/en/routes/da-nang-to-hoi-an`,
    });
  });

  test('AC26 the cover of og:image answers 200 with a JPEG, with no login', async ({ request }) => {
    const head = headOf((await htmlOf(request, '/en/routes/hoi-an-to-hue')).html);
    const [image] = metaContents(head, 'og:image');
    const response = await request.get(image ?? '');

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/jpeg');
  });

  test('AC26 a route with no cover has the shared image of the language, with its alt, and no ImageObject', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const { html } = await htmlOf(request, '/en/routes/da-nang-to-hue');
    const head = headOf(html);
    const graph = graphOf(html);

    expect(metaContents(head, 'og:image')).toEqual([
      expect.stringMatching(new RegExp(`^${origin}/en/opengraph-image`)),
    ]);
    expect(metaContents(head, 'og:image:alt')).toEqual([
      `${BRAND}: private car with driver across Central Vietnam`,
    ]);
    expect(nodeOf(graph, 'ImageObject')).toBeUndefined();
    expect(nodeOf(graph, 'WebPage')).not.toHaveProperty('primaryImageOfPage');
    expect(nodeOf(graph, 'Product')).not.toHaveProperty('image');
  });

  test('AC31 a route with only the price of a 4-seat car has one Offer, at the VND price the page shows', async ({
    request,
  }) => {
    const { html } = await htmlOf(request, '/en/routes/da-nang-to-hue');

    expect(nodeOf(graphOf(html), 'Product')?.offers).toEqual([
      expect.objectContaining({ name: '4-seat car', price: '1200000', priceCurrency: 'VND' }),
    ]);
    expect(html).toContain('1,200,000\u00a0VND');
  });

  test('AC26 the cover has the alt of the SEO section, every image has a width and a height, and only the cover has fetchpriority high', async ({
    request,
  }) => {
    const { html } = await htmlOf(request, '/en/routes/hue-to-hoi-an');
    const body = html.slice(html.indexOf('<body'));
    const images = tagsOf(body, 'img');

    expect(images.length).toBeGreaterThan(1);
    expect(images.filter((image) => image.fetchpriority === 'high')).toEqual([
      expect.objectContaining({ alt: 'Private car route from Hue to Hoi An' }),
    ]);
    for (const image of images) {
      expect(image.width, image.src).toBeTruthy();
      expect(image.height, image.src).toBeTruthy();
      if (image.fetchpriority !== 'high') {
        expect(image.loading, image.src).toBe('lazy');
        expect(image.alt, image.src).toBe('');
      }
    }
  });

  for (const path of ['/vi/routes/hoi-an-to-hue', '/en/routes/no-such-route']) {
    test(`AC27 ${path} answers 404 with noindex, the title of the 404 page, and no canonical, hreflang or WebPage`, async ({
      request,
    }) => {
      const { status, html } = await htmlOf(request, path);
      const head = headOf(html);
      const { canonical, hreflang } = linksOf(head);
      const title = path.startsWith('/vi') ? 'Không tìm thấy trang' : 'Page not found';

      expect(status).toBe(404);
      expect(metaContents(head, 'robots')).toEqual(['noindex']);
      expect(titlesOf(head)).toEqual([`${title} · ${BRAND}`]);
      expect(metaContents(head, 'description')).toEqual([]);
      expect(canonical).toEqual([]);
      expect(hreflang).toEqual({});
      expect(jsonLdScriptsOf(html).join('')).not.toMatch(/WebPage|Product/);
    });
  }

  test('AC30 the old en slug of the seed answers 308 to the current slug of Da Nang → Hoi An', async ({
    request,
    baseURL,
  }) => {
    const response = await request.get('/en/routes/danang-to-hoi-an', { maxRedirects: 0 });

    expect(response.status()).toBe(308);
    expect(new URL(response.headers().location ?? '', baseURL).pathname).toBe(
      '/en/routes/da-nang-to-hoi-an',
    );
  });

  test('AC30 the page an old slug leads to has the canonical of its current slug', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const response = await request.get('/en/routes/danang-to-hoi-an');
    const { canonical } = linksOf(headOf(await response.text()));

    expect(response.url()).toBe(`${origin}/en/routes/da-nang-to-hoi-an`);
    expect(canonical).toEqual([`${origin}/en/routes/da-nang-to-hoi-an`]);
  });
});
