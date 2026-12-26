import { type APIRequestContext, expect } from '@playwright/test';

import { test } from './support/fixtures';

// robots.txt, sitemap.xml and the indexing flag of the web (Story "Nền SEO" of PCAR-8, AC33 and AC34; SEO section of
// the SPEC, "Chung cho mọi trang của web" and Kiểm 8). Read on the responses the server sends, as a crawler reads them.
//
// The flag is SITE_INDEXING, on only when it is exactly "true". It is on for the apps the E2E starts on this machine
// (apps.web.env of project.yaml), so the tests of the flag on are tagged @local; it is off on Development, Staging and
// the temporary Production host until the launch, so the tests of the flag off run only on an environment, when
// E2E_BASE_URL is set (plan of PCAR-8, Testing).

/** The six home pages, by URL prefix, and the hreflang of each (SEO section of the SPEC). */
const HOME_PAGES = [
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

/** The lines of robots.txt, without blank lines and comments. */
async function robotsLinesOf(request: APIRequestContext): Promise<string[]> {
  const response = await request.get('/robots.txt');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('text/plain');
  return (await response.text())
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

type SitemapUrl = { loc: string; links: Record<string, string>; tags: string[] };

/** Every `<url>` of sitemap.xml: its `<loc>`, its `xhtml:link` by hreflang, and the names of its child tags. */
async function sitemapUrlsOf(request: APIRequestContext): Promise<SitemapUrl[]> {
  const response = await request.get('/sitemap.xml');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('xml');
  const xml = await response.text();
  expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  return [...xml.matchAll(/<url>(.*?)<\/url>/gs)].map(([, body = '']) => ({
    loc: /<loc>([^<]+)<\/loc>/.exec(body)?.[1] ?? '',
    links: Object.fromEntries(
      [
        ...body.matchAll(
          /<xhtml:link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"\s*\/>/g,
        ),
      ].map(([, hreflang = '', href = '']) => [hreflang, href]),
    ),
    tags: [...body.matchAll(/<([a-z:]+)[\s>]/g)].map(([, tag = '']) => tag),
  }));
}

/** The content of each `<meta name="robots">` in the `<head>` of the response of a path. */
async function robotsMetaOf(request: APIRequestContext, path: string): Promise<string[]> {
  const response = await request.get(path);
  expect(response.status(), path).toBe(200);
  const head = (await response.text()).split('</head>')[0] ?? '';
  return [...head.matchAll(/<meta\s+name="robots"\s+content="([^"]*)"/g)].map(
    ([, content = '']) => content,
  );
}

test.describe('the indexing flag on @local', () => {
  test('AC33 robots.txt lets every crawler crawl every path and points to the absolute URL of the sitemap', async ({
    request,
    baseURL,
  }) => {
    const lines = await robotsLinesOf(request);

    // One group, for every crawler, with no group of its own for any bot (Q33 of the SPEC).
    expect(lines.filter((line) => /^user-agent:/i.test(line))).toEqual(['User-Agent: *']);
    expect(lines).toContain('Allow: /');
    expect(lines.filter((line) => /^disallow:/i.test(line))).toEqual([]);
    expect(lines).toContain(`Sitemap: ${originOf(baseURL)}/sitemap.xml`);
  });

  // Since Epic PCAR-52 the sitemap also has the route list and the route pages after the home pages (AC29, in
  // route-list-seo.spec.ts).
  test('AC33 sitemap.xml lists the six home pages first, with no /about or /products', async ({
    request,
    baseURL,
  }) => {
    const urls = await sitemapUrlsOf(request);

    expect(urls.map((url) => url.loc).slice(0, HOME_PAGES.length)).toEqual(
      HOME_PAGES.map(({ prefix }) => `${originOf(baseURL)}/${prefix}`),
    );
    expect(urls.filter((url) => /\/(about|products)\b/.test(url.loc))).toEqual([]);
  });

  test('AC33 every home page of the sitemap has an xhtml:link to its six versions and x-default to /en', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const versions: Record<string, string> = {
      ...Object.fromEntries(
        HOME_PAGES.map(({ prefix, hreflang }): [string, string] => [
          hreflang,
          `${origin}/${prefix}`,
        ]),
      ),
      'x-default': `${origin}/en`,
    };

    const homes = (await sitemapUrlsOf(request)).slice(0, HOME_PAGES.length);
    for (const url of homes) expect(url.links, url.loc).toEqual(versions);
  });

  test('AC33 the sitemap writes no lastmod, changefreq or priority', async ({ request }) => {
    for (const url of await sitemapUrlsOf(request)) {
      expect(url.tags.filter((tag) => ['lastmod', 'changefreq', 'priority'].includes(tag))).toEqual(
        [],
      );
    }
  });

  test('AC33 every page of the sitemap answers 200 and is not blocked by noindex', async ({
    request,
  }) => {
    // Since Epic PCAR-52 the sitemap of the seed has about fifty pages, the route pages included (AC29), which the dev
    // server compiles on their first request: more than the 30 seconds of a test. Epic PCAR-152 adds its information
    // pages in the six languages.
    test.setTimeout(300_000);
    for (const url of await sitemapUrlsOf(request)) {
      const robots = await robotsMetaOf(request, new URL(url.loc).pathname);

      expect(
        robots.filter((content) => content.includes('noindex')),
        url.loc,
      ).toEqual([]);
    }
  });

  test('AC34 with the flag on, the home page has no noindex', async ({ request }) => {
    expect(await robotsMetaOf(request, '/en')).toEqual([]);
  });
});

test.describe('the indexing flag off, on an environment', () => {
  test.skip(!process.env.E2E_BASE_URL, 'Off only on an environment'); // reason: the E2E on this machine runs with the flag on (plan of PCAR-8, Testing)

  test('AC34 robots.txt blocks every crawler', async ({ request }) => {
    const lines = await robotsLinesOf(request);

    expect(lines.filter((line) => /^user-agent:/i.test(line))).toEqual(['User-Agent: *']);
    expect(lines).toContain('Disallow: /');
    expect(lines.filter((line) => /^allow:/i.test(line))).toEqual([]);
  });

  for (const { prefix } of HOME_PAGES) {
    test(`AC34 /${prefix} has noindex`, async ({ request }) => {
      const robots = await robotsMetaOf(request, `/${prefix}`);

      expect(robots.some((content) => content.includes('noindex'))).toBe(true);
    });
  }
});
