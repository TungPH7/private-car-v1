import { expect, type APIRequestContext } from '@playwright/test';

import { test } from './support/fixtures';

// The head tags and the JSON-LD of the home page (Story "Nền SEO" of PCAR-8, AC32; SEO section of the SPEC, "Chung cho
// mọi trang của web", USR-HOME01 and Kiểm 1, 3, 5 and 6). Read on the HTML of the response, before any script runs, as
// a crawler that reads HTML only. The shared image, og:image and og:image:alt, is the Story "Ảnh chia sẻ theo ngôn ngữ".

/** The six languages: URL prefix, `<html lang>` and hreflang, og:locale (SEO section of the SPEC). */
const LANGUAGES = [
  { prefix: 'en', tag: 'en', ogLocale: 'en_US' },
  { prefix: 'vi', tag: 'vi', ogLocale: 'vi_VN' },
  { prefix: 'ko', tag: 'ko', ogLocale: 'ko_KR' },
  { prefix: 'zh', tag: 'zh-Hans', ogLocale: 'zh_CN' },
  { prefix: 'ja', tag: 'ja', ogLocale: 'ja_JP' },
  { prefix: 'fr', tag: 'fr', ogLocale: 'fr_FR' },
] as const;

/** The strings of the SEO section of the SPEC for USR-HOME01, word for word. */
const HOME = {
  en: {
    title: 'Private car with driver in Central Vietnam',
    description:
      'Private car with driver in Central Vietnam: Da Nang, Hoi An, Hue. Airport transfers, Hai Van Pass, day trips, fixed price per car. Chat with us to book.',
    imageAlt: 'Lantern Drivers: private car with driver across Central Vietnam',
  },
  vi: {
    title: 'Thuê xe riêng có tài xế ở miền Trung',
    description:
      'Thuê xe riêng có tài xế miền Trung: Đà Nẵng, Hội An, Huế. Đón tiễn sân bay, đèo Hải Vân, tour trong ngày, xe 4, 7 chỗ, giá cố định theo xe. Nhắn tin để đặt xe.',
    imageAlt: 'Lantern Drivers: thuê xe riêng có tài xế khắp miền Trung',
  },
} as const;

const BRAND = 'Lantern Drivers';

type Attributes = Record<string, string>;
type JsonNode = Record<string, unknown>;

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

/** The content of each `<meta property|name="…">` of that key, in the order of the head. */
function metaContents(head: string, key: string): string[] {
  return tagsOf(head, 'meta')
    .filter((meta) => meta.property === key || meta.name === key)
    .map((meta) => meta.content ?? '');
}

/** The href of each `<link rel="alternate" hreflang>`, by its hreflang. */
function hreflangsOf(head: string): Record<string, string> {
  return Object.fromEntries(
    tagsOf(head, 'link')
      .filter((link) => link.rel === 'alternate' && link.hreflang)
      .map((link): [string, string] => [link.hreflang ?? '', link.href ?? '']),
  );
}

/** Every `application/ld+json` block of the page, parsed. */
function jsonLdOf(html: string): JsonNode[] {
  return [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
    ([, json]) => JSON.parse(json ?? '{}') as JsonNode,
  );
}

async function htmlOf(request: APIRequestContext, path: string): Promise<string> {
  const response = await request.get(path);
  expect(response.status(), path).toBe(200);
  return response.text();
}

for (const language of ['en', 'vi'] as const) {
  test(`AC32 /${language} has the title and the meta description of the SPEC`, async ({
    request,
  }) => {
    const head = headOf(await htmlOf(request, `/${language}`));

    expect(decode(/<title>([^<]*)<\/title>/.exec(head)?.[1] ?? '')).toBe(
      `${HOME[language].title} · ${BRAND}`,
    );
    expect(metaContents(head, 'description')).toEqual([HOME[language].description]);
  });

  test(`AC32 /${language} has the Open Graph of the page and a large image Twitter card`, async ({
    request,
    baseURL,
  }) => {
    const head = headOf(await htmlOf(request, `/${language}`));
    const current = LANGUAGES.find(({ prefix }) => prefix === language);

    expect(metaContents(head, 'og:type')).toEqual(['website']);
    expect(metaContents(head, 'og:site_name')).toEqual([BRAND]);
    expect(metaContents(head, 'og:title')).toEqual([HOME[language].title]);
    expect(metaContents(head, 'og:description')).toEqual([HOME[language].description]);
    expect(metaContents(head, 'og:url')).toEqual([`${originOf(baseURL)}/${language}`]);
    expect(metaContents(head, 'og:locale')).toEqual([current?.ogLocale]);
    expect(metaContents(head, 'og:locale:alternate')).toEqual(
      LANGUAGES.filter(({ prefix }) => prefix !== language).map(({ ogLocale }) => ogLocale),
    );
    expect(metaContents(head, 'twitter:card')).toEqual(['summary_large_image']);
    // Its own Open Graph keeps the shared image of `[locale]/opengraph-image`, with the alt of the SEO section.
    expect(metaContents(head, 'og:image')).toHaveLength(1);
    expect(metaContents(head, 'og:image:alt')).toEqual([HOME[language].imageAlt]);
  });
}

for (const { prefix, tag, ogLocale } of LANGUAGES) {
  test(`AC32 /${prefix} has the lang ${tag}, its own canonical, hreflang to the six languages and x-default to /en`, async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const html = await htmlOf(request, `/${prefix}`);
    const head = headOf(html);

    expect(html).toMatch(new RegExp(`<html[^>]* lang="${tag}"`));
    expect(
      tagsOf(head, 'link')
        .filter((link) => link.rel === 'canonical')
        .map((link) => link.href),
    ).toEqual([`${origin}/${prefix}`]);
    expect(hreflangsOf(head)).toEqual({
      ...Object.fromEntries(LANGUAGES.map((other) => [other.tag, `${origin}/${other.prefix}`])),
      'x-default': `${origin}/en`,
    });
    expect(metaContents(head, 'og:locale')).toEqual([ogLocale]);
  });

  test(`AC32 /${prefix} has one JSON-LD, a @graph of the Organization, the WebSite and its WebPage`, async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const html = await htmlOf(request, `/${prefix}`);
    const blocks = jsonLdOf(html);

    expect(blocks).toHaveLength(1);
    const graph = blocks[0]?.['@graph'] as JsonNode[];
    expect(blocks[0]?.['@context']).toBe('https://schema.org');
    expect(graph.map((node) => node['@type'])).toEqual(['Organization', 'WebSite', 'WebPage']);

    // Every @id the graph points at is an entity of the graph.
    const ids = graph.map((node) => node['@id']);
    const references = [...JSON.stringify(graph).matchAll(/\{"@id":"([^"]+)"\}/g)].map(
      ([, id]) => id,
    );
    expect(references.length).toBeGreaterThan(0);
    for (const reference of references) expect(ids).toContain(reference);

    expect(graph[0]).toMatchObject({ '@id': `${origin}/#organization`, url: `${origin}/` });
    expect(graph[1]).toMatchObject({
      '@id': `${origin}/#website`,
      url: `${origin}/`,
      inLanguage: LANGUAGES.map((language) => language.tag),
    });
    // The WebPage is the page itself, in the language of its <html lang>.
    expect(graph[2]).toMatchObject({
      '@id': `${origin}/${prefix}#webpage`,
      url: `${origin}/${prefix}`,
      inLanguage: tag,
    });
    expect(JSON.stringify(graph)).not.toMatch(/aggregateRating|"review"|icon\.svg/);
  });
}

/** The width and the height of a PNG, from its IHDR chunk, after the 8 bytes of its signature. */
function pngSizeOf(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(bytes.subarray(12, 16).toString('ascii')).toBe('IHDR');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

for (const { prefix } of LANGUAGES) {
  test(`AC32 /${prefix} shares a PNG of 1200 × 630 in its language, with its alt`, async ({
    request,
  }) => {
    const head = headOf(await htmlOf(request, `/${prefix}`));
    const [imageUrl = ''] = metaContents(head, 'og:image');
    const [alt = ''] = metaContents(head, 'og:image:alt');

    // An image of this language, drawn at request time by the server of the page.
    expect(new URL(imageUrl).pathname).toBe(`/${prefix}/opengraph-image`);
    expect(metaContents(head, 'og:image:type')).toEqual(['image/png']);
    expect(metaContents(head, 'og:image:width')).toEqual(['1200']);
    expect(metaContents(head, 'og:image:height')).toEqual(['630']);
    // The alt names the brand of the configuration, and none of the words of the image of the template.
    expect(alt.startsWith(BRAND)).toBe(true);
    expect(alt.length).toBeGreaterThan(BRAND.length + 10);
    expect(alt).not.toMatch(/Next.js|server-first|enterprise/i);

    const image = await request.get(imageUrl);
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toBe('image/png');
    expect(pngSizeOf(await image.body())).toEqual({ width: 1200, height: 630 });
  });
}

test('AC32 the WebPage of /vi has the title and the meta description of the page', async ({
  request,
}) => {
  const [block] = jsonLdOf(await htmlOf(request, '/vi'));
  const webPage = (block?.['@graph'] as JsonNode[]).find((node) => node['@type'] === 'WebPage');

  expect(webPage).toMatchObject({ name: HOME.vi.title, description: HOME.vi.description });
});

test('AC32 the 404 page, never indexed, has no WebPage in JSON-LD and no meta description', async ({
  request,
}) => {
  const response = await request.get('/en/khong-co');
  const html = await response.text();

  expect(response.status()).toBe(404);
  expect(html).not.toContain('WebPage');
  expect(metaContents(headOf(html), 'description')).toEqual([]);
});
