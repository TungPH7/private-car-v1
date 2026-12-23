import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { type APIRequestContext, expect, type Page } from '@playwright/test';

import { test } from './support/fixtures';
import {
  graphOf,
  headOf,
  htmlOf,
  linksOf,
  metaContents,
  sitemapUrlsOf,
  titlesOf,
} from './support/html-head';
import {
  buildWeb,
  NO_HOURLY_PACKAGES,
  noTours,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-104, Story PCAR-118. The SEO of the page of the hourly car hire /{locale}/hourly-car-hire and its place in
// the sitemap (SEO section of the SPEC, USR-TRIP03 and Kiểm 3 and 4): the title, meta description, one H1, canonical,
// hreflang and JSON-LD (AC11), and the sitemap (AC9); with no package, 200 with "No packages yet" and the chat buttons,
// `noindex, follow`, and no place in the sitemap, until the first package (AC11); the link of the list of day trips,
// which is there with a package only, under the cards or under "No day trips yet" (AC1, AC2); no form with no valid
// WhatsApp number (AC12); and 500 with noindex while the web has never read the packages (NFR3). Read on the responses
// the server sends, before any script runs, as a crawler reads them.
//
// The tests on the seed are tagged @local: they need an api with the data of the dev profile (PCAR-110) and the indexing
// flag on, which the apps this machine starts have. The others run on a web of their own, on a stub api the test drives.

const PATH = '/hourly-car-hire';

/** The strings of USR-TRIP03 in the SEO section of the SPEC, word for word. */
const HOURLY = {
  en: {
    title: 'Hourly car hire: Da Nang, Hoi An, Hue · Lantern Drivers',
    name: 'Hourly car hire: Da Nang, Hoi An, Hue',
    description:
      'Hire a car with a driver by the hour in Da Nang, Hoi An and Hue. Pick hours and km, choose a 4- or 7-seat car, and go where you like. Message us to book.',
    heading: 'Hourly car hire with a driver',
    home: 'Home',
    label: 'Hourly car hire',
    offers: [
      ['4 hours, up to 50 km, 4-seat car', '800000'],
      ['4 hours, up to 50 km, 7-seat car', '1000000'],
      ['8 hours, up to 100 km, 4-seat car', '1300000'],
    ],
  },
  vi: {
    title: 'Thuê xe theo giờ: Đà Nẵng, Hội An, Huế · Lantern Drivers',
    name: 'Thuê xe theo giờ: Đà Nẵng, Hội An, Huế',
    description:
      'Thuê xe có tài xế theo giờ ở Đà Nẵng, Hội An và Huế. Chọn gói giờ và km, xe 4 chỗ hoặc 7 chỗ, rồi tự chọn nơi muốn đi. Nhắn tin cho chúng tôi để đặt xe.',
    heading: 'Thuê xe theo giờ có tài xế',
    home: 'Trang chủ',
    label: 'Thuê xe theo giờ',
    offers: [
      ['4 giờ, tối đa 50 km, Xe 4 chỗ', '800000'],
      ['4 giờ, tối đa 50 km, Xe 7 chỗ', '1000000'],
      ['8 giờ, tối đa 100 km, Xe 4 chỗ', '1300000'],
    ],
  },
} as const;

/** The six languages, each with its hreflang. */
const LANGUAGES = [
  { prefix: 'en', hreflang: 'en' },
  { prefix: 'vi', hreflang: 'vi' },
  { prefix: 'ko', hreflang: 'ko' },
  { prefix: 'zh', hreflang: 'zh-Hans' },
  { prefix: 'ja', hreflang: 'ja' },
  { prefix: 'fr', hreflang: 'fr' },
] as const;

/** The versions of the page on a host: the six languages, and x-default to /en. */
const versionsOn = (origin: string) => ({
  ...Object.fromEntries(
    LANGUAGES.map(({ prefix, hreflang }) => [hreflang, `${origin}/${prefix}${PATH}`]),
  ),
  'x-default': `${origin}/en${PATH}`,
});

function originOf(baseURL: string | undefined): string {
  if (!baseURL) throw new Error('baseURL is not set');
  return new URL(baseURL).origin;
}

/** The text of every H1 or H3 of a document, its tags left out. */
const headingsOf = (html: string, level: 1 | 3) =>
  [...html.matchAll(new RegExp(`<h${level}[^>]*>(.*?)</h${level}>`, 'gs'))].map(([, body = '']) =>
    body.replace(/<[^>]*>/g, ''),
  );

test.describe('the SEO of the hourly car hire on the seed @local', () => {
  for (const prefix of ['en', 'vi'] as const) {
    test(`AC11 /${prefix}${PATH} has the title, meta description and one H1 of the SPEC, one H3 per package, and no noindex`, async ({
      request,
    }) => {
      const { status, html } = await htmlOf(request, `/${prefix}${PATH}`);
      const head = headOf(html);

      expect(status).toBe(200);
      expect(html).toMatch(new RegExp(`<html[^>]* lang="${prefix}"`));
      expect(titlesOf(head)).toEqual([HOURLY[prefix].title]);
      expect(metaContents(head, 'description')).toEqual([HOURLY[prefix].description]);
      expect(metaContents(head, 'og:title')).toEqual([HOURLY[prefix].name]);
      expect(metaContents(head, 'og:description')).toEqual([HOURLY[prefix].description]);
      expect(headingsOf(html, 1)).toEqual([HOURLY[prefix].heading]);
      expect(headingsOf(html, 3)).toEqual(
        expect.arrayContaining(
          prefix === 'en'
            ? ['4 hours · up to 50 km', '8 hours · up to 100 km']
            : ['4 giờ · tối đa 50 km', '8 giờ · tối đa 100 km'],
        ),
      );
      expect(metaContents(head, 'robots').join()).not.toContain('noindex');
    });

    test(`AC11 /${prefix}${PATH} has one JSON-LD, with the breadcrumb and a Product with one Offer per package and car with a price`, async ({
      request,
      baseURL,
    }) => {
      const url = `${originOf(baseURL)}/${prefix}${PATH}`;
      const copy = HOURLY[prefix];
      const graph = graphOf((await htmlOf(request, `/${prefix}${PATH}`)).html);

      expect(graph.map((node) => node['@type'])).toEqual([
        'Organization',
        'WebSite',
        'WebPage',
        'BreadcrumbList',
        'Product',
      ]);
      expect(graph[2]).toMatchObject({
        '@id': `${url}#webpage`,
        url,
        name: copy.name,
        description: copy.description,
        inLanguage: prefix,
        isPartOf: { '@id': `${originOf(baseURL)}/#website` },
        breadcrumb: { '@id': `${url}#breadcrumb` },
        mainEntity: { '@id': `${url}#product` },
      });
      expect(graph[3]).toMatchObject({
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { position: 1, name: copy.home, item: `${originOf(baseURL)}/${prefix}` },
          { position: 2, name: copy.label, item: url },
        ],
      });
      expect(graph[4]).toMatchObject({
        '@id': `${url}#product`,
        name: copy.heading,
        brand: { '@type': 'Brand', name: 'Lantern Drivers' },
        offers: copy.offers.map(([name, price]) => ({
          '@type': 'Offer',
          name,
          price,
          priceCurrency: 'VND',
          url,
          seller: { '@id': `${originOf(baseURL)}/#organization` },
        })),
      });
      expect(JSON.stringify(graph)).not.toMatch(/availability|USD|FAQPage|aggregateRating|review/);
    });
  }

  test('AC11 each language has the canonical of itself and hreflang to the six languages, x-default to /en', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    for (const { prefix } of LANGUAGES) {
      const { html } = await htmlOf(request, `/${prefix}${PATH}`);
      const { canonical, hreflang } = linksOf(headOf(html));

      expect(canonical).toEqual([`${origin}/${prefix}${PATH}`]);
      expect(hreflang).toEqual(versionsOn(origin));
    }
  });

  test('AC9 the sitemap has the page in the six languages, each with its versions and x-default', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const pages = (await sitemapUrlsOf(request)).filter((url) => url.loc.endsWith(PATH));

    expect(pages.map((url) => url.loc)).toEqual(
      LANGUAGES.map(({ prefix }) => `${origin}/${prefix}${PATH}`),
    );
    for (const url of pages) expect(url.links, url.loc).toEqual(versionsOn(origin));
  });
});

// A web of its own on a stub api, with the indexing flag on: the steps below run in order on the same server.
const PORTS = STUB_SITE_PORTS.hourlyCarHire;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** The configuration of the stub api: a phone number, and the WhatsApp value of the test. */
const settingsWith = (whatsapp?: string) => ({
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { phone: '15555550102', ...(whatsapp === undefined ? {} : { whatsapp }) },
  updatedAt: '2026-12-22T10:00:00Z',
});

/** One package, with a 4-seat price only. */
const ONE_PACKAGE = {
  vndPerUsd: 26_000,
  packages: [
    {
      id: 'stub-package-8-hours',
      hours: 8,
      kmLimit: 100,
      prices: [{ vehicleType: 'seat-4', vnd: 1_300_000, extraHourVnd: null, extraKmVnd: null }],
    },
  ],
};

/** The answer of `GET /api/v1/tours?locale=` with one tour, visible in English. */
const oneTour = (locale: string) => ({
  locale,
  vndPerUsd: 26_000,
  localesWithTours: ['en'],
  tours:
    locale === 'en'
      ? [
          {
            id: 'stub-tour-hue-city-tour-3-sites',
            slug: 'hue-city-tour-3-sites',
            name: 'Hue City Tour – 3 Sites',
            startPlace: { id: 'place-hue', name: 'Hue' },
            durationMinutes: 480,
            prices: [{ vehicleType: 'seat-4', vnd: 700_000 }],
            coverImage: null,
            alternates: [{ locale: 'en', slug: 'hue-city-tour-3-sites' }],
          },
        ]
      : [],
});

test.describe('AC1, AC2, AC11, AC12 and NFR3 on a stub api with the indexing flag on @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: settingsWith('15555550100') });
    api.setRouteListMode({
      kind: 'answer',
      bodyOf: (locale) => ({ locale, vndPerUsd: 26_000, localesWithRoutes: [], routes: [] }),
    });
    api.setTourListMode({ kind: 'answer', bodyOf: oneTour });
    api.setHourlyPackagesMode({ kind: 'hang' });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS, { SITE_INDEXING: 'true' });
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** Calls the webhook of the web as the api does after a change: the tag of the data that changed, with the secret. */
  async function revalidate(page: Page, tag: 'routes' | 'brand'): Promise<void> {
    const webhook = await page.request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: [tag] },
    });
    expect(webhook.status()).toBe(200);
  }

  /** Waits until a read of the web answers the value, within the 30 seconds a change may take (NFR1). */
  async function expectSoon<T>(read: () => Promise<T>, value: T): Promise<void> {
    await expect.poll(read, { timeout: 30_000, intervals: [1_000] }).toEqual(value);
  }

  /** The status of a page, and the robots meta tags of its response. */
  async function robotsOf(request: APIRequestContext, path: string) {
    const { status, html } = await htmlOf(request, `${WEB_URL}${path}`);
    return { status, robots: metaContents(headOf(html), 'robots') };
  }

  const hourlyLink = (page: Page) =>
    page.getByRole('main').getByRole('link', { name: /^Hourly car hire/ });

  test('NFR3 while the web has never read the packages, the page answers 500 with noindex, and the list of day trips 200 with no link to it', async ({
    page,
    request,
  }) => {
    const { status, html } = await htmlOf(request, `${WEB_URL}/en${PATH}`);
    expect(status).toBe(500);
    expect(html).toMatch(/<meta name="robots" content="[^"]*noindex/);

    const response = await page.goto(`${WEB_URL}/en/day-trips`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Hue City Tour – 3 Sites' })).toBeVisible();
    await expect(hourlyLink(page)).toHaveCount(0);
  });

  test('AC11 with no package, the page answers 200 with "No packages yet" and the chat buttons, and no form', async ({
    page,
    request,
  }) => {
    api?.setHourlyPackagesMode({ kind: 'answer', body: NO_HOURLY_PACKAGES });
    await revalidate(page, 'routes');
    await expectSoon(async () => (await robotsOf(request, `/en${PATH}`)).status, 200);

    await page.goto(`${WEB_URL}/en${PATH}`);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 2 })).toHaveText(['No packages yet']);
    await expect(
      main.getByText('Hourly packages are coming soon. Message us with your plans.'),
    ).toBeVisible();
    expect(
      await main
        .getByRole('link')
        .evaluateAll((links) => links.map((link) => [link.textContent, link.getAttribute('href')])),
    ).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Call', 'tel:+15555550102'],
    ]);
    await expect(main.getByRole('form')).toHaveCount(0);
  });

  test('AC11 with no package, every language has noindex, follow, no canonical or hreflang, and only Organization and WebSite', async ({
    request,
  }) => {
    for (const { prefix } of LANGUAGES) {
      const { status, html } = await htmlOf(request, `${WEB_URL}/${prefix}${PATH}`);
      const head = headOf(html);

      expect(status, prefix).toBe(200);
      expect(metaContents(head, 'robots'), prefix).toEqual(['noindex, follow']);
      expect(linksOf(head), prefix).toEqual({ canonical: [], hreflang: {} });
      expect(
        graphOf(html).map((node) => node['@type']),
        prefix,
      ).toEqual(['Organization', 'WebSite']);
    }
  });

  test('AC1 and AC9 with no package, the list of day trips has no link to the page, and the sitemap has no entry of it', async ({
    page,
    request,
  }) => {
    const xml = (await htmlOf(request, `${WEB_URL}/sitemap.xml`)).html;
    expect(xml).toContain(`${WEB_URL}/en/day-trips`);
    expect(xml).not.toContain(PATH);

    await page.goto(`${WEB_URL}/en/day-trips`);
    await expect(page.getByRole('heading', { name: 'Hue City Tour – 3 Sites' })).toBeVisible();
    await expect(hourlyLink(page)).toHaveCount(0);
  });

  test('AC11 within 30 seconds of the first package, the page is indexed in every language and in the sitemap', async ({
    page,
    request,
  }) => {
    api?.setHourlyPackagesMode({ kind: 'answer', body: ONE_PACKAGE });
    await revalidate(page, 'routes');
    await expectSoon(() => robotsOf(request, `/en${PATH}`), { status: 200, robots: [] });

    expect(linksOf(headOf((await htmlOf(request, `${WEB_URL}/ko${PATH}`)).html))).toEqual({
      canonical: [`${WEB_URL}/ko${PATH}`],
      hreflang: versionsOn(WEB_URL),
    });
    const urls = await sitemapUrlsOf(request, `${WEB_URL}/sitemap.xml`);
    expect(urls.filter((url) => url.loc.endsWith(PATH)).map((url) => url.loc)).toEqual(
      LANGUAGES.map(({ prefix }) => `${WEB_URL}/${prefix}${PATH}`),
    );
  });

  test('AC2 with a package and no visible tour, the link to the page is under "No day trips yet"', async ({
    page,
  }) => {
    api?.setTourListMode({ kind: 'answer', bodyOf: noTours });
    await revalidate(page, 'routes');
    const empty = page.getByRole('heading', { level: 2, name: 'No day trips yet' });
    await expectSoon(async () => {
      await page.goto(`${WEB_URL}/en/day-trips`);
      return empty.count();
    }, 1);

    await expect(hourlyLink(page)).toHaveAttribute('href', `/en${PATH}`);
    const top = async (locator: ReturnType<Page['locator']>) =>
      (await locator.boundingBox())?.y ?? 0;
    expect(await top(hourlyLink(page))).toBeGreaterThan(await top(empty));
  });

  for (const [name, whatsapp] of [
    ['no number', undefined],
    ['a value that is no number', 'chat with us'],
  ] as const) {
    test(`AC12 with ${name} for WhatsApp, the form is gone with no empty space, and the other contact buttons stay`, async ({
      page,
    }) => {
      const form = page.locator('form.ld-booking');
      const formCount = async () => {
        await page.goto(`${WEB_URL}/en${PATH}`);
        return form.count();
      };
      api?.setMode({ kind: 'answer', body: settingsWith('15555550100') });
      await revalidate(page, 'brand');
      await expectSoon(formCount, 1);
      api?.setMode({ kind: 'answer', body: settingsWith(whatsapp) });
      await revalidate(page, 'brand');
      await expectSoon(formCount, 0);

      const packages = page.getByRole('region', { name: 'Packages and prices' });
      await expect(packages.locator('.ld-package')).toHaveCount(1);
      const bottomOf = async (locator: ReturnType<Page['locator']>) => {
        const box = await locator.boundingBox();
        if (!box) throw new Error('not drawn');
        return box.y + box.height;
      };
      expect(await bottomOf(packages)).toBe(
        await bottomOf(packages.getByText('Price per car, not per person.')),
      );
      await expect(page.getByRole('main').locator('a[href="tel:+15555550102"]')).toBeVisible();
      await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
    });
  }
});
