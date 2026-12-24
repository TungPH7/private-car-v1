import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { expect, type Page } from '@playwright/test';

import { collectErrors, type Engine, ENGINES, newEngineContext } from './support/engines';
import { test } from './support/fixtures';
import { graphOf, htmlOf } from './support/html';
import { pricesOf, sidewaysScroll } from './support/price-layout';
import {
  bothCars,
  ROUTE_SLUGS,
  routeDetailOf,
  routeListOf,
  STUB_SETTINGS,
  type StubPrices,
  VND_PER_USD,
} from './support/route-data';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-140, Story PCAR-144. Every price of the web is a number of the language, a no-break space and "VND", then
// about how much in USD (AC1), in the summary sentences too (AC2), on the route list (USR-ROUT01), a route page
// (USR-ROUT02), the list of day trips (USR-TRIP01), a tour page (USR-TRIP02) and the hourly car hire (USR-TRIP03).
// Prices of seven and eight digits fit their cards from 390 px to 1440 px, with "VND" under its number on the narrow
// cards only (AC3); the JSON-LD keeps plain numbers (AC4); and nothing but the prices looks different (AC24). The admin,
// which keeps "₫" (AC4), is e2e/vnd-prices.spec.ts; the last comparison of AC24, with the French label, is of the Story
// "Trang tuyến ở 6 ngôn ngữ và với mọi cách nhập".
//
// Tagged @local: the pages run on a web of their own, on a stub api with the data below and of support/route-data.ts.

const PORTS = STUB_SITE_PORTS.vndPrices;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** The tours of the stub api, the same in every language: the example of AC2, then prices of seven and eight digits. */
const TOURS = [
  {
    slug: 'hue-city-tour-3-sites',
    name: 'Hue City Tour – 3 Sites',
    prices: bothCars(700_000, 800_000),
  },
  { slug: 'hue-dmz-tour', name: 'Hue DMZ Tour', prices: bothCars(1_300_000, 1_600_000) },
  { slug: 'hue-long-tour', name: 'Hue Long Tour', prices: bothCars(12_500_000, 13_500_000) },
] as const;

/** The first tour again, on a page with no exchange rate; the list does not have it. */
const TOUR_WITH_NO_RATE = { ...TOURS[0], slug: 'hue-city-tour-with-no-rate' };

function tourSummary(
  locale: string,
  tour: { readonly slug: string; readonly name: string; readonly prices: StubPrices },
) {
  return {
    id: `stub-tour-${tour.slug}`,
    ...tour,
    startPlace: { id: 'place-hue', name: 'Hue' },
    durationMinutes: 480,
    coverImage: null,
    alternates: [{ locale, slug: tour.slug }],
  };
}

const tourListOf = (locale: string) => ({
  locale,
  vndPerUsd: VND_PER_USD,
  localesWithTours: [locale],
  tours: TOURS.map((tour) => tourSummary(locale, tour)),
});

function tourDetailOf(locale: string, slug: string) {
  const tour = [...TOURS, TOUR_WITH_NO_RATE].find((candidate) => candidate.slug === slug);
  if (tour === undefined) return null;
  return {
    locale,
    vndPerUsd: tour === TOUR_WITH_NO_RATE ? null : VND_PER_USD,
    tour: {
      ...tourSummary(locale, tour),
      nameEn: tour.name,
      seoTitle: tour.name,
      seoDescription: `${tour.name} by private car.`,
      intro: null,
      included: ['Private car and driver'],
      excluded: ['Entrance tickets'],
      itinerary: ['Imperial City', 'Thien Mu Pagoda', 'Khai Dinh Tomb'].map((name) => ({
        kind: 'PLACE',
        time: null,
        place: { id: `place-${name}`, name, description: null, image: null },
      })),
    },
  };
}

/** The hourly packages: seven digits, then eight, each with an extra hour of the same size. */
const HOURLY_PACKAGES = {
  vndPerUsd: VND_PER_USD,
  packages: [
    [1_300_000, 1_600_000],
    [12_500_000, 13_500_000],
  ].map((prices, index) => ({
    id: `stub-package-${index}`,
    hours: 4 * (index + 1),
    kmLimit: 50 * (index + 1),
    prices: bothCars(prices[0] ?? 0, prices[1] ?? 0).map((price) => ({
      ...price,
      extraHourVnd: price.vnd,
      extraKmVnd: 8_000,
    })),
  })),
};

/** The five pages of AC1, each with the price of 1,300,000 VND. */
const PAGES = {
  'the route list': '/routes',
  'a route page': `/routes/${ROUTE_SLUGS.full}`,
  'the list of day trips': '/day-trips',
  'a tour page': '/day-trips/hue-dmz-tour',
  'the hourly car hire': '/hourly-car-hire',
} as const;

/** The same pages with prices of eight digits, where the page above has none at its top. */
const EIGHT_DIGIT_PAGES = [`/routes/${ROUTE_SLUGS.eightDigits}`, '/day-trips/hue-long-tour'];

/** 1,300,000 as each language writes it: French with narrow no-break spaces. */
const AMOUNT = {
  en: '1,300,000',
  vi: '1.300.000',
  ja: '1,300,000',
  ko: '1,300,000',
  zh: '1,300,000',
  fr: '1\u202f300\u202f000',
} as const;

const WIDTHS = [390, 600, 900, 1024, 1440] as const;

/** The text of a page, hidden parts included, without its scripts and styles. */
const textOf = (page: Page) =>
  page.evaluate(() => {
    const body = document.body.cloneNode(true) as HTMLElement;
    for (const element of body.querySelectorAll('script, style')) element.remove();
    return `${document.title} ${body.textContent}`;
  });

/** The style of the text of the first element that matches: size, weight and line height. */
const typeOf = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => {
      const { fontSize, fontWeight, lineHeight } = getComputedStyle(element);
      return `${fontSize} ${fontWeight} ${lineHeight}`;
    });

test.describe('prices in VND on a stub api @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: STUB_SETTINGS });
    api.setRouteListMode({ kind: 'answer', bodyOf: routeListOf });
    api.setRouteMode({ kind: 'answer', bodyOf: routeDetailOf });
    api.setTourListMode({ kind: 'answer', bodyOf: tourListOf });
    api.setTourMode({ kind: 'answer', bodyOf: tourDetailOf });
    api.setHourlyPackagesMode({ kind: 'answer', body: HOURLY_PACKAGES });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  async function open(page: Page, path: string): Promise<void> {
    const response = await page.goto(`${WEB_URL}${path}`);
    expect(response?.status(), path).toBe(200);
  }

  for (const [locale, amount] of Object.entries(AMOUNT)) {
    test(`AC1 on /${locale}, the five pages write 1,300,000 dong as "${amount.replaceAll('\u202f', ' ')} VND" and ~$50, and no "₫"`, async ({
      page,
    }) => {
      const errors = collectErrors(page);
      for (const [name, path] of Object.entries(PAGES)) {
        await open(page, `/${locale}${path}`);

        const texts = (await pricesOf(page)).map(({ text }) => text);
        expect(texts, name).toContain(`${amount}\u00a0VND`);
        const text = await textOf(page);
        expect(text, name).toContain('~$50');
        expect(text, name).not.toContain('₫');
        // Every "VND" of the page is one of those prices: no other place writes it its own way.
        const written = (await page.getByRole('main').textContent())?.match(/VND/g);
        expect(written, name).toHaveLength(texts.length);
      }
      expect(errors).toEqual([]);
    });
  }

  for (const [path, sentence] of [
    [
      `/en/routes/${ROUTE_SLUGS.hueToHoiAn}`,
      'Private car from Hue to Hoi An: ≈ 3 hours, 120 km. Fixed price from 1,200,000\u00a0VND (~$46) per car, in a 4- or 7-seat car.',
    ],
    [
      `/vi/routes/${ROUTE_SLUGS.hueToHoiAn}`,
      'Xe riêng từ Huế đến Hội An: ≈ 3 giờ, 120 km. Giá cố định từ 1.200.000\u00a0VND (~$46) cho cả xe, chọn xe 4 chỗ hoặc 7 chỗ.',
    ],
    [
      '/en/day-trips/hue-city-tour-3-sites',
      'Private day trip from Hue: ≈ 8 hours, including Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price from 700,000\u00a0VND (~$27) per car, in a 4- or 7-seat car.',
    ],
    [
      `/en/routes/${ROUTE_SLUGS.noRate}`,
      'Private car from Hue to Hoi An: ≈ 3 hours, 120 km. Fixed price from 1,200,000\u00a0VND per car, in a 4- or 7-seat car.',
    ],
    [
      `/en/day-trips/${TOUR_WITH_NO_RATE.slug}`,
      'Private day trip from Hue: ≈ 8 hours, including Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price from 700,000\u00a0VND per car, in a 4- or 7-seat car.',
    ],
  ] as const) {
    test(`AC2 the HTML of the server for ${path} has the summary sentence, word for word`, async ({
      request,
    }) => {
      const { status, html } = await htmlOf(request, `${WEB_URL}${path}`);

      expect(status).toBe(200);
      expect(html).toContain(`>${sentence}<`);
    });
  }

  for (const width of WIDTHS) {
    test(`AC3 at ${width} px, no price of seven or eight digits is cut, out of its card or over another, and the page does not scroll sideways`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      // The short numbers of English, the long words of French, and the dots of Vietnamese.
      for (const locale of ['en', 'vi', 'fr']) {
        for (const path of [...Object.values(PAGES), ...EIGHT_DIGIT_PAGES]) {
          const at = `/${locale}${path}`;
          await open(page, at);
          await page.evaluate(() => document.fonts.ready);

          const prices = await pricesOf(page);
          expect(prices.length, at).toBeGreaterThan(0);
          expect(
            prices.filter(
              ({ numberWhole, outOf, over }) => !numberWhole || outOf.length > 0 || over !== '',
            ),
            at,
          ).toEqual([]);
          expect(await sidewaysScroll(page), at).toBeLessThanOrEqual(0);
        }
      }
    });
  }

  test('AC3 "VND" is under the number on the cards of routes and tours and for a whole package, and nowhere else', async ({
    page,
  }) => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });

      for (const path of [PAGES['the route list'], PAGES['the list of day trips']]) {
        await open(page, `/en${path}`);
        expect((await pricesOf(page)).every(({ unitUnder }) => unitUnder)).toBe(true);
      }
      for (const [path, cards] of [
        [`/routes/${ROUTE_SLUGS.full}`, 'More routes from Da Nang Airport'],
        [`/routes/${ROUTE_SLUGS.eightDigits}`, 'More routes from Da Nang Airport'],
        ['/day-trips/hue-dmz-tour', 'More day trips from Hue'],
        ['/day-trips/hue-long-tour', 'More day trips from Hue'],
      ] as const) {
        await open(page, `/en${path}`);
        const prices = await pricesOf(page);
        // The "from" price, the summary sentence and the two price cards.
        expect(prices.filter(({ section }) => section !== cards)).toHaveLength(4);
        for (const { text, section, unitUnder } of prices) {
          expect(unitUnder, `${path} at ${width} px: ${text} in "${section}"`).toBe(
            section === cards,
          );
        }
      }
      await open(page, '/en/hourly-car-hire');
      expect((await pricesOf(page)).map(({ text, unitUnder }) => [text, unitUnder])).toEqual(
        ['1,300,000', '1,600,000', '12,500,000', '13,500,000'].flatMap((amount) => [
          [`${amount}\u00a0VND`, true],
          [`${amount}\u00a0VND`, false],
          ['8,000\u00a0VND', false],
        ]),
      );
    }
  });

  test('AC4 the JSON-LD of a route, a tour and the hourly car hire has plain numbers, in VND', async ({
    request,
  }) => {
    const offersOf = async (path: string) => {
      const graph = graphOf((await htmlOf(request, `${WEB_URL}${path}`)).html);
      expect(JSON.stringify(graph), path).not.toMatch(/₫|\d\s?VND/);
      const offers = JSON.stringify(graph).matchAll(
        /"price":("?[^,"]+"?),"priceCurrency":"([^"]+)"/g,
      );
      return [...offers].map(([, price, currency]) => [price, currency]);
    };

    expect(await offersOf(`/en${PAGES['a route page']}`)).toEqual([
      ['"1300000"', 'VND'],
      ['"1600000"', 'VND'],
    ]);
    expect(await offersOf(`/en${PAGES['a tour page']}`)).toEqual([
      ['"1300000"', 'VND'],
      ['"1600000"', 'VND'],
    ]);
    expect(await offersOf(`/en${PAGES['the hourly car hire']}`)).toEqual([
      ['"1300000"', 'VND'],
      ['"1600000"', 'VND'],
      ['"12500000"', 'VND'],
      ['"13500000"', 'VND'],
    ]);
  });

  for (const width of [390, 1440]) {
    test(`AC24 at ${width} px, the cards and the prices keep their shape, order and sizes, with "VND" in 13/18 600 under the number`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });

      for (const path of ['/en/routes', '/en/day-trips', '/en/day-trips/hue-dmz-tour']) {
        await open(page, path);
        const card = page.locator('.ld-route-card').first();
        const box = await card.boundingBox();
        expect((box?.width ?? 0) / (box?.height ?? 1), `the 4:5 card of ${path}`).toBeCloseTo(
          0.8,
          2,
        );
        const cells = await card
          .locator('dl > div')
          .first()
          .evaluate((column) => [...column.children].map((cell) => cell.tagName));
        expect(cells, `the car, its VND price and its USD price on ${path}`).toEqual([
          'DT',
          'DD',
          'DD',
        ]);
        expect(await typeOf(page, '.ld-route-card dt')).toBe('13px 600 18px');
        expect(await typeOf(page, '.ld-route-card .ld-vnd__amount')).toBe('16px 700 22px');
        expect(await typeOf(page, '.ld-route-card .ld-vnd__unit')).toBe('13px 600 18px');
        expect(await typeOf(page, '.ld-route-card dd:last-child')).toBe('13px 400 18px');
      }

      // The price cards of a tour: the VND price and the USD price as before, on one line each.
      expect(await typeOf(page, '.ld-price-card__vnd')).toBe('26px 800 32px');
      expect(await typeOf(page, '.ld-price-card__usd')).toBe('16px 600 26px');

      await open(page, '/en/hourly-car-hire');
      expect(await typeOf(page, '.ld-package .ld-vnd__amount')).toBe('26px 800 32px');
      expect(await typeOf(page, '.ld-package .ld-vnd__unit')).toBe('13px 600 18px');
      expect(await typeOf(page, '.ld-package .ld-price-card__usd')).toBe('16px 600 26px');
    });
  }

  for (const engine of Object.keys(ENGINES) as Engine[]) {
    test(`AC1 AC3 in ${engine}, the price of a card copies as one line, "1,300,000 VND"`, async () => {
      const browser = await ENGINES[engine].launch();
      try {
        const context = await newEngineContext(browser, {
          viewport: { width: 900, height: 900 },
          baseURL: WEB_URL,
        });
        // The CSP of production upgrades http to https, which WebKit does on localhost too: its font comes from this
        // server all the same, so the prices are as wide as on a real host.
        await context.route(
          (url) => url.protocol === 'https:' && url.hostname === 'localhost',
          async (route) => {
            const url = route.request().url().replace('https:', 'http:');
            const response = await route.fetch({ url });
            const headers = { ...response.headers(), 'access-control-allow-origin': '*' };
            await route.fulfill({ response, headers });
          },
        );
        const page = await context.newPage();
        for (const [path, card] of [
          ['/en/routes', '.ld-route-card'],
          ['/en/day-trips/hue-long-tour', '.ld-route-card:has-text("DMZ")'],
          ['/en/hourly-car-hire', '.ld-package'],
        ] as const) {
          await page.goto(path);
          const loaded = await page.evaluate(async () => {
            await document.fonts.ready;
            return document.fonts.check('800 26px "Zalando Sans"', '1,300,000');
          });
          expect(loaded, `the font of ${path}`).toBe(true);
          const copied = await page
            .locator(`${card} dd`)
            .first()
            .evaluate((price) => {
              const selection = getSelection();
              selection?.selectAllChildren(price);
              return selection?.toString() ?? '';
            });
          expect(copied.replaceAll('\u00a0', ' '), path).toBe('1,300,000 VND');
          // Its cards hold prices of eight digits too: they fit in every engine.
          expect(
            (await pricesOf(page)).filter(({ outOf }) => outOf.length > 0),
            path,
          ).toEqual([]);
        }
      } finally {
        await browser.close();
      }
    });
  }
});
