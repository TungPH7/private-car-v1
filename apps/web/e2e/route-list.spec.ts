import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import { collectErrors } from './support/engines';
import { test } from './support/fixtures';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_SITE_PORTS,
  STUB_REVALIDATE_SECRET,
} from './support/stub-site';

// Epic PCAR-52 (Story PCAR-63, Sub-task PCAR-65). The route list /{locale}/routes (USR-ROUT01): one card per visible
// route of the language, in the order of the admin, with its cover or the ld-photo placeholder, "origin → destination",
// the time and the distance, the "Airport pickup" badge and the price of each car (AC13); prices in VND as the language
// writes them and about how much in USD (AC24), VND only with no exchange rate (AC25); a page of 200 that says there is
// no route yet, with the chat buttons, when the language has none (AC14); and the last list the web read when the api
// stops answering (AC22). The noindex, sitemap and hreflang of AC14 are Story PCAR-72; the footer of AC14, with no
// column "Popular routes", and its column with the routes of the stub (AC15), are Story PCAR-75.
//
// The tests on the seed are tagged @local: they need an api with the data of the dev profile (PCAR-61), which the apps
// this machine starts have. The others run on a web of their own, on a stub api the test drives.

/** The H1 of the page, which names the list of cards. */
const H1 = 'Private car routes across Central Vietnam';

/** The visible routes of the seed in English, in the order of the admin (R__seed_dev_routes.sql of the api). */
const SEED_ROUTES_EN = [
  'Da Nang → Hoi An',
  'Da Nang Airport → Hoi An',
  'Hue → Hoi An',
  'Hoi An → Da Nang',
  'Da Nang Airport → Da Nang',
  'Da Nang → Hue',
  'Hoi An → Hue',
];

/** The list of cards of the page, named by its H1. */
function cardList(page: Page, name = H1): Locator {
  return page.getByRole('list', { name });
}

/** The card of a route, by its name. */
function card(page: Page, name: string): Locator {
  return page.locator('.ld-route-card', { has: page.getByRole('heading', { name, exact: true }) });
}

/** The names of the cards, in order. */
async function cardNames(page: Page, name = H1): Promise<string[]> {
  return cardList(page, name).getByRole('heading', { level: 2 }).allInnerTexts();
}

/** The price columns of a card: each car, its VND price, and its USD price when there is one. */
async function priceColumns(routeCard: Locator): Promise<string[][]> {
  return routeCard
    .locator('.ld-route-card__price')
    .evaluateAll((columns) =>
      columns.map((column) =>
        Array.from(column.children).map((cell) => (cell.textContent ?? '').replace(/\s/g, ' ')),
      ),
    );
}

test.describe('the route list on the seed @local', () => {
  test('AC13 at 390 px, each visible route has a card in the order of the admin, and the page has no error', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = collectErrors(page);

    const response = await page.goto('/en/routes');

    expect(response?.status()).toBe(200);
    const names = await cardNames(page);
    expect(names.filter((name) => SEED_ROUTES_EN.includes(name))).toEqual(SEED_ROUTES_EN);
    // Huế → Đà Nẵng of the seed is hidden.
    expect(names).not.toContain('Hue → Da Nang');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(H1);
    expect(errors).toEqual([]);
  });

  test('AC13 every cover shows, with no broken image, and a route with no cover has the ld-photo placeholder', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/en/routes');

    for (const image of await cardList(page).locator('img').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
        .toBe(true);
      await expect(image).toHaveAttribute('alt', '');
    }
    const noCover = card(page, 'Da Nang → Hue');
    await expect(noCover.locator('img')).toHaveCount(0);
    await expect(noCover.locator('.ld-route-card__media')).toHaveAttribute('aria-hidden', 'true');
  });

  test('AC13 a card shows the time and the distance, "≈ 3 hours · 120 km"', async ({ page }) => {
    await page.goto('/en/routes');

    await expect(card(page, 'Hue → Hoi An').locator('.ld-route-card__meta')).toHaveText(
      '≈ 3 hours · 120 km',
    );
    await expect(card(page, 'Da Nang → Hue').locator('.ld-route-card__meta')).toHaveText(
      '≈ 2 hours 30 minutes · 100 km',
    );
  });

  test('AC13 only the routes from an airport have the "Airport pickup" badge', async ({ page }) => {
    await page.goto('/en/routes');

    for (const name of SEED_ROUTES_EN) {
      await expect(card(page, name).getByText('Airport pickup', { exact: true })).toHaveCount(
        name.startsWith('Da Nang Airport') ? 1 : 0,
      );
    }
  });

  test('AC13 a click anywhere on a card opens the page of its route', async ({ page }) => {
    await page.goto('/en/routes');

    await card(page, 'Hue → Hoi An')
      .locator('.ld-route-card__body')
      .click({
        position: { x: 10, y: 10 },
      });

    await page.waitForURL('**/en/routes/hue-to-hoi-an');
  });

  test('AC13 the Vietnamese list names the places in Vietnamese, with no route that has no Vietnamese page', async ({
    page,
  }) => {
    await page.goto('/vi/routes');

    const names = await cardNames(page, 'Tuyến xe riêng khắp miền Trung Việt Nam');
    expect(names).toContain('Huế → Hội An');
    expect(names).not.toContain('Hội An → Huế');
    await expect(
      card(page, 'Huế → Hội An').getByRole('link', { name: 'Huế → Hội An' }),
    ).toHaveAttribute('href', '/vi/routes/hue-di-hoi-an');
  });

  test('AC24 with the rate of 26,000 VND, a card shows 1,200,000 VND as English writes it, and ~$46', async ({
    page,
  }) => {
    await page.goto('/en/routes');

    const hueToHoiAn = card(page, 'Hue → Hoi An');
    expect(await priceColumns(hueToHoiAn)).toEqual([
      ['4 seats', '1,200,000 VND', '~$46'],
      ['7 seats', '1,500,000 VND', '~$58'],
    ]);
    await expect(hueToHoiAn.getByText('~$46')).toHaveAttribute('aria-label', 'about 46 US dollars');
  });

  test('AC24 a card shows 1.200.000 VND as Vietnamese writes it', async ({ page }) => {
    await page.goto('/vi/routes');

    expect(await priceColumns(card(page, 'Huế → Hội An'))).toEqual([
      ['Xe 4 chỗ', '1.200.000 VND', '~$46'],
      ['Xe 7 chỗ', '1.500.000 VND', '~$58'],
    ]);
  });

  test('AC24 a car with no price is not on the card: no empty column, "0 VND" or "Contact"', async ({
    page,
  }) => {
    await page.goto('/en/routes');

    const daNangToHue = card(page, 'Da Nang → Hue');
    expect(await priceColumns(daNangToHue)).toEqual([['4 seats', '1,200,000 VND', '~$46']]);
    await expect(daNangToHue).not.toContainText(/7 seats|(?<![\d.,])0\sVND|Contact/);
  });
});

// A web of its own on a stub api: the steps below run in order on the same server, and the build takes a while.
const PORTS = STUB_SITE_PORTS.routeList;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** The configuration of the stub api: two chat channels. */
const SETTINGS = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { whatsapp: '15555550100', phone: '15555550102' },
  updatedAt: '2026-12-16T10:00:00Z',
};

/** A visible route of the stub api, with no cover, as the stub api serves no image. */
function stubRoute(
  locale: string,
  slug: string,
  from: string,
  to: string,
  prices: { vehicleType: 'seat-4' | 'seat-7'; vnd: number }[],
) {
  return {
    id: `stub-route-${slug}`,
    slug,
    name: `${from} to ${to}`,
    origin: { id: `place-${from}`, name: from, nameEn: from, isAirport: false },
    destination: { id: `place-${to}`, name: to, nameEn: to, isAirport: false },
    distanceKm: 120,
    durationMinutes: 180,
    prices,
    coverImage: null,
    alternates: [{ locale, slug }],
  };
}

/** The prices of AC24: 1,200,000 VND and 1,313,000 VND, about 46 and 51 dollars at 26,000 VND (50.5 rounds up). */
const AC24_PRICES = [
  { vehicleType: 'seat-4' as const, vnd: 1_200_000 },
  { vehicleType: 'seat-7' as const, vnd: 1_313_000 },
];

/** The answer of `GET /api/v1/routes?locale=` with these routes. */
function routeList(locale: string, vndPerUsd: number | null, routes: unknown[]) {
  return { locale, vndPerUsd, localesWithRoutes: routes.length > 0 ? [locale] : [], routes };
}

/** Two routes in each language, with the prices of AC24. */
function twoRoutes(vndPerUsd: number | null) {
  return (locale: string) =>
    routeList(locale, vndPerUsd, [
      stubRoute(locale, 'hue-to-hoi-an', 'Hue', 'Hoi An', AC24_PRICES),
      stubRoute(locale, 'hoi-an-to-hue', 'Hoi An', 'Hue', [
        { vehicleType: 'seat-4', vnd: 1_300_000 },
      ]),
    ]);
}

test.describe('AC14, AC22, AC24 and AC25 on a stub api @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: SETTINGS });
    api.setRouteListMode({ kind: 'hang' });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** Calls the webhook of the web as the api does when a route changes: the tag `routes`, with the secret. */
  async function revalidateRoutes(page: Page): Promise<void> {
    const webhook = await page.request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: ['routes'] },
    });
    expect(webhook.status()).toBe(200);
  }

  /** Waits until the page of a language shows these cards, as the web reads the api again after the webhook. */
  async function expectCards(page: Page, path: string, names: string[]): Promise<void> {
    await expect
      .poll(
        async () => {
          const response = await page.goto(`${WEB_URL}${path}`);
          if (response?.status() !== 200) return [`status ${response?.status()}`];
          return cardNames(page);
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toEqual(names);
  }

  test('NFR3 answers 500 with noindex while the web has never read a list of routes', async ({
    page,
  }) => {
    const response = await page.request.get(`${WEB_URL}/en/routes`);

    expect(response.status()).toBe(500);
    expect(await response.text()).toMatch(/<meta name="robots" content="[^"]*noindex/);
  });

  test('AC25 with no exchange rate in the admin, the cards show VND only, and no USD price at all', async ({
    page,
  }) => {
    api?.setRouteListMode({ kind: 'answer', bodyOf: twoRoutes(null) });
    await revalidateRoutes(page);

    await expectCards(page, '/en/routes', ['Hue → Hoi An', 'Hoi An → Hue']);

    expect(await priceColumns(card(page, 'Hue → Hoi An'))).toEqual([
      ['4 seats', '1,200,000 VND'],
      ['7 seats', '1,313,000 VND'],
    ]);
    await expect(cardList(page)).not.toContainText('$');
  });

  test('AC24 with the rate of 26,000 VND, 1,200,000 VND is about $46 and 1,313,000 VND about $51', async ({
    page,
  }) => {
    api?.setRouteListMode({ kind: 'answer', bodyOf: twoRoutes(26_000) });
    await revalidateRoutes(page);

    await expect
      .poll(
        async () => {
          await page.goto(`${WEB_URL}/en/routes`);
          return priceColumns(card(page, 'Hue → Hoi An'));
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toEqual([
        ['4 seats', '1,200,000 VND', '~$46'],
        ['7 seats', '1,313,000 VND', '~$51'],
      ]);
    await page.goto(`${WEB_URL}/vi/routes`);
    expect(await priceColumns(card(page, 'Hue → Hoi An'))).toEqual([
      ['Xe 4 chỗ', '1.200.000 VND', '~$46'],
      ['Xe 7 chỗ', '1.313.000 VND', '~$51'],
    ]);
  });

  test('AC14 with no visible route in the language, the page answers 200 with "No routes yet" and the chat buttons', async ({
    page,
  }) => {
    api?.setRouteListMode({
      kind: 'answer',
      bodyOf: (locale) => routeList(locale, 26_000, []),
    });
    await revalidateRoutes(page);

    await expect
      .poll(
        async () => {
          const response = await page.goto(`${WEB_URL}/en/routes`);
          return response?.status() === 200 && (await page.getByText('No routes yet').count());
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toBe(1);

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 2, name: 'No routes yet' })).toBeVisible();
    await expect(
      main.getByText('Routes are coming soon. Message us with your trip.'),
    ).toBeVisible();
    const buttons = await main
      .getByRole('link')
      .evaluateAll((links) => links.map((link) => [link.textContent, link.getAttribute('href')]));
    expect(buttons).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Call', 'tel:+15555550102'],
    ]);
    await expect(main.getByRole('region', { name: "Can't find your route?" })).toHaveCount(0);
  });

  test('AC14 with no visible route in the language, the footer has no column "Popular routes"', async ({
    page,
  }) => {
    api?.setRouteListMode({
      kind: 'answer',
      bodyOf: (locale) => routeList(locale, 26_000, []),
    });
    await revalidateRoutes(page);
    await expect
      .poll(
        async () => {
          await page.goto(`${WEB_URL}/en/routes`);
          return page.getByText('No routes yet').count();
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toBe(1);

    const footer = page.getByRole('contentinfo');
    await expect(footer).toBeVisible();
    // The column "Help" is the only one left (AC4 of PCAR-152).
    await expect(footer.getByRole('navigation')).toHaveCount(1);
    await expect(footer.getByText('Popular routes')).toHaveCount(0);
    // The main menu stays: each of its pages answers 200 (AC15, AC3 of PCAR-104, AC9 of PCAR-154).
    await expect(
      page.getByRole('banner').getByRole('navigation', { name: 'Main' }).getByRole('link'),
    ).toHaveText(['Routes', 'Day trips', 'Cars', 'Drivers']);
  });

  test('AC15 with two visible routes, the footer of every page lists both in a column "Popular routes"', async ({
    page,
  }) => {
    api?.setRouteListMode({ kind: 'answer', bodyOf: twoRoutes(26_000) });
    await revalidateRoutes(page);
    await expectCards(page, '/en/routes', ['Hue → Hoi An', 'Hoi An → Hue']);

    for (const path of ['/en', '/en/routes']) {
      await page.goto(`${WEB_URL}${path}`);
      await expect(
        page
          .getByRole('contentinfo')
          .getByRole('navigation', { name: 'Popular routes' })
          .getByRole('link'),
      ).toHaveText(['Hue to Hoi An', 'Hoi An to Hue']);
    }
  });

  test('AC22 when the api stops answering, the page answers 200 with the last list the web read', async ({
    page,
  }) => {
    api?.setRouteListMode({ kind: 'answer', bodyOf: twoRoutes(26_000) });
    await revalidateRoutes(page);
    await expectCards(page, '/en/routes', ['Hue → Hoi An', 'Hoi An → Hue']);

    api?.setRouteListMode({ kind: 'hang' });
    await revalidateRoutes(page);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await page.goto(`${WEB_URL}/en/routes`);
      expect(response?.status()).toBe(200);
      expect(await cardNames(page)).toEqual(['Hue → Hoi An', 'Hoi An → Hue']);
    }
  });
});
