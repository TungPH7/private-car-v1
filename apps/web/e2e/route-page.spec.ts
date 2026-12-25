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

// Epic PCAR-52 (Story PCAR-66, Sub-task PCAR-68). The page of a route /{locale}/routes/{slug} (USR-ROUT02.1–.12): the
// cover or the ld-photo placeholder, the name of the route as the one H1, the time and the distance, and the "from"
// price with USD in the first screen of a phone (AC16); the summary sentence the web builds, in the HTML of the server,
// under the name and before the intro (AC16); a price card per car with a price (AC17); prices as the language writes
// them and about how much in USD (AC24), VND only with no exchange rate (AC25); the 404 page of Lantern Drivers for a
// route with no page in the language or an unknown slug (AC27); and the last page the web read when the api stops
// answering (AC22). The title, JSON-LD, canonical, hreflang and the 308 of an old slug are Story PCAR-73.
//
// The tests on the seed are tagged @local: they need an api with the data of the dev profile (PCAR-61), which the apps
// this machine starts have. The others run on a web of their own, on a stub api the test drives.

/** A phone of 390 px, as in AC16. */
const PHONE = { width: 390, height: 844 };

/** The sentence of the example of AC16: Huế → Hội An of the seed, at the rate of 26,000 VND. */
const HUE_TO_HOI_AN_SENTENCE =
  'Private car from Hue to Hoi An: ≈ 3 hours, 120 km. Fixed price from 1,200,000 VND (~$46) per car, in a 4- or 7-seat car.';

/** Text with the spaces of Intl as plain spaces. */
function plain(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** The "from" price of the top of the page: the line right after the name of the route. */
function fromPrice(page: Page): Locator {
  return page.getByRole('heading', { level: 1 }).locator('xpath=following-sibling::p[1]');
}

/** Where the content of a block of the page starts and ends, without the padding of the block. */
type Content = { top: number; bottom: number; left: number; right: number };

/**
 * The content of each block of the main content of the page, from the summary under the top of the page to the end. The
 * margin of the page is in the column of a RouteSection, which has an id, and in the padding of any other block.
 */
async function blocksOf(page: Page): Promise<Content[]> {
  return page.getByRole('main').evaluate((main) =>
    Array.from(main.children)
      .slice(1)
      .map((block) => {
        const box = block.getBoundingClientRect();
        const style = getComputedStyle(block);
        const side = block.matches('section[id]') ? block.firstElementChild! : block;
        const column = side.getBoundingClientRect();
        const { paddingLeft, paddingRight } = getComputedStyle(side);
        return {
          top: box.top + Number.parseFloat(style.paddingTop),
          bottom: box.bottom - Number.parseFloat(style.paddingBottom),
          left: column.left + Number.parseFloat(paddingLeft),
          right: column.right - Number.parseFloat(paddingRight),
        };
      }),
  );
}

/** The space between each block and the next one, in whole pixels. */
function gapsOf(blocks: readonly Content[]): number[] {
  return blocks.slice(1).map((block, index) => Math.round(block.top - blocks[index]!.bottom));
}

/** The price cards of the page: each part of each card, one line per part. */
async function priceCards(page: Page): Promise<string[][]> {
  return page
    .locator('.ld-price-card')
    .evaluateAll((cards) =>
      cards.map((card) =>
        Array.from(card.children).map((part) =>
          (part.textContent ?? '').replace(/\s+/g, ' ').trim(),
        ),
      ),
    );
}

/** Whether the whole of an element lies in the first screen of the page, before any scroll. */
async function inFirstScreen(locator: Locator, height: number): Promise<boolean> {
  const box = await locator.boundingBox();
  return box !== null && box.y >= 0 && box.y + box.height <= height;
}

test.describe('the route page on the seed @local', () => {
  test('AC16 at 390 px, the first screen has the cover, the one H1, the time, the distance and the "from" price with USD', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    const errors = collectErrors(page);

    const response = await page.goto('/en/routes/hue-to-hoi-an');

    expect(response?.status()).toBe(200);
    const cover = page.getByRole('img', { name: 'Private car route from Hue to Hoi An' });
    await expect
      .poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    await expect(cover).toHaveAttribute('fetchpriority', 'high');
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveText('Hue to Hoi An private car');
    expect(plain(await fromPrice(page).innerText())).toBe('from 1,200,000 VND ~$46 per car');
    const duration = page.getByText('≈ 3 hours', { exact: true });
    const distance = page.getByText(/^120\skm$/);
    for (const part of [cover, h1, fromPrice(page), duration, distance]) {
      expect(await inFirstScreen(part, PHONE.height)).toBe(true);
    }
    expect(errors).toEqual([]);
  });

  test('AC16 a route with no cover shows the ld-photo placeholder, with no broken image and no error', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    const errors = collectErrors(page);

    const response = await page.goto('/en/routes/da-nang-to-hue');

    expect(response?.status()).toBe(200);
    // No image but the photos of the cards of the other routes from Da Nang, at the end of the page (USR-ROUT02.18).
    await expect(page.getByRole('main').locator('img:not(.ld-route-card__media)')).toHaveCount(0);
    const placeholder = page.getByRole('main').locator('[aria-hidden="true"]').first();
    expect(await inFirstScreen(placeholder, PHONE.height)).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Da Nang to Hue private car');
    expect(errors).toEqual([]);
  });

  test('AC16 the summary sentence is in the HTML of the server, under the name and before the intro', async ({
    request,
  }) => {
    const response = await request.get('/en/routes/hue-to-hoi-an');
    const html = await response.text();

    const h1At = html.indexOf('Hue to Hoi An private car</h1>');
    const sentenceAt = html.indexOf(HUE_TO_HOI_AN_SENTENCE.replace(' VND', '\u00a0VND'));
    const introAt = html.indexOf('The road leaves Hue for the coast');
    expect(h1At).toBeGreaterThan(-1);
    expect(sentenceAt).toBeGreaterThan(h1At);
    expect(introAt).toBeGreaterThan(sentenceAt);
  });

  test('AC16 with no intro and the 4-seat price only, the block has the sentence alone, ending "in a 4-seat car."', async ({
    page,
  }) => {
    await page.goto('/en/routes/da-nang-to-hue');

    const summary = page.getByRole('main').getByText(/^Private car from Da Nang to Hue:/);
    await expect(summary).toHaveText(
      'Private car from Da Nang to Hue: ≈ 2 hours 30 minutes, 100 km. Fixed price from 1,200,000 VND (~$46) per car, in a 4-seat car.',
    );
    await expect(summary.locator('xpath=following-sibling::p')).toHaveCount(0);
  });

  test('AC17 AC24 the prices have a card per car: the car, VND, USD and how many it fits', async ({
    page,
  }) => {
    await page.goto('/en/routes/hue-to-hoi-an');

    await expect(
      page
        .getByRole('region', { name: 'Prices: Hue to Hoi An' })
        .getByRole('heading', { level: 2 }),
    ).toBeVisible();
    expect(await priceCards(page)).toEqual([
      ['4 seats', '1,200,000 VND', '~$46', 'Fits up to 3 passengers'],
      ['7 seats', '1,500,000 VND', '~$58', 'Fits up to 6 passengers'],
    ]);
    await expect(page.locator('.ld-price-card').getByText('~$46')).toHaveAttribute(
      'aria-label',
      'about 46 US dollars',
    );
  });

  test('AC17 AC24 a route with no 7-seat price has one card, and no 7-seat chip, "0 VND" or "Contact"', async ({
    page,
  }) => {
    await page.goto('/en/routes/da-nang-to-hue');

    expect(await priceCards(page)).toEqual([
      ['4 seats', '1,200,000 VND', '~$46', 'Fits up to 3 passengers'],
    ]);
    // The top of the page and the prices; the cards of the other routes from Da Nang, at the end, have prices of their own.
    for (const part of [
      page.getByRole('heading', { level: 1 }).locator('..'),
      page.getByRole('region', { name: 'Prices: Da Nang to Hue', exact: true }),
    ]) {
      await expect(part).not.toContainText(/7 seats|(?<![\d.,])0\sVND|Contact/);
    }
  });

  test('AC24 the Vietnamese page writes its prices as Vietnamese does', async ({ page }) => {
    await page.goto('/vi/routes/hue-di-hoi-an');

    expect(plain(await fromPrice(page).innerText())).toBe('từ 1.200.000 VND ~$46 mỗi xe');
    expect(await priceCards(page)).toEqual([
      ['Xe 4 chỗ', '1.200.000 VND', '~$46', 'Hợp cho tối đa 3 khách'],
      ['Xe 7 chỗ', '1.500.000 VND', '~$58', 'Hợp cho tối đa 6 khách'],
    ]);
  });

  // PCAR-141: the frame of the page (section "Khung trang" of docs/specs/PCAR-140/plan.md). Each block has its own
  // column of 1200 px, the margin of the page inside it, and the space above it.
  const EVERY_BLOCK = '/en/routes/da-nang-to-hoi-an';

  test('PCAR-141 the blocks stand 48 px apart on a phone, and 80 px on a desktop, 64 px above the call to action', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.goto(EVERY_BLOCK);
    const onPhone = gapsOf(await blocksOf(page));
    expect(onPhone.length).toBeGreaterThanOrEqual(4);
    expect(onPhone).toEqual(onPhone.map(() => 48));

    await page.setViewportSize({ width: 1440, height: 900 });
    const onDesktop = gapsOf(await blocksOf(page));
    expect(onDesktop).toEqual([...onDesktop.slice(1).map(() => 80), 64]);
  });

  test('PCAR-141 the margin of the content is 16 px at 390 and 700 px, and the content is 1136 px wide from 1200 px', async ({
    page,
  }) => {
    for (const [width, margin] of [
      [390, 16],
      [700, 16],
      [900, 32],
      [1200, 32],
      [1440, 152],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(EVERY_BLOCK);
      const { clientWidth } = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
      }));
      for (const block of await blocksOf(page)) {
        expect([Math.round(block.left), Math.round(clientWidth - block.right)]).toEqual([
          margin,
          margin,
        ]);
      }
    }
  });

  test('PCAR-141 the page never scrolls sideways, from 320 to 1440 px', async ({ page }) => {
    for (const path of [EVERY_BLOCK, '/en/routes/hue-to-hoi-an']) {
      await page.goto(path);
      for (const width of [320, 390, 600, 900, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} at ${width} px`).toBe(0);
      }
    }
  });

  test('AC27 a route with no published Vietnamese translation answers the 404 page, with 404 and noindex', async ({
    page,
    request,
  }) => {
    const response = await request.get('/vi/routes/hoi-an-to-hue', { maxRedirects: 0 });

    expect(response.status()).toBe(404);
    expect(await response.text()).toMatch(/<meta name="robots" content="noindex"\/?>/);
    await page.goto('/vi/routes/hoi-an-to-hue');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Không tìm thấy trang');
  });

  for (const path of ['/en/routes/no-such-route', '/en/routes/Not_A_Slug']) {
    test(`AC27 an unknown slug, ${path}, answers the 404 page with 404 and noindex`, async ({
      page,
      request,
    }) => {
      const response = await request.get(path, { maxRedirects: 0 });

      expect(response.status()).toBe(404);
      expect(await response.text()).toMatch(/<meta name="robots" content="noindex"\/?>/);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    });
  }
});

// A web of its own on a stub api: the steps below run in order on the same server, and the build takes a while.
const PORTS = STUB_SITE_PORTS.routePage;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** The configuration of the stub api: two chat channels. */
const SETTINGS = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { whatsapp: '15555550100', phone: '15555550102' },
  updatedAt: '2026-12-16T10:00:00Z',
};

/** The slug of the route of the stub api, the same in every language. */
const SLUG = 'hue-to-hoi-an';

/** The answer of `GET /api/v1/routes/{slug}?locale=` for Huế → Hội An, with no cover, and the prices of AC24. */
function routeDetail(vndPerUsd: number | null) {
  return (locale: string, slug: string) =>
    slug !== SLUG
      ? null
      : {
          locale,
          vndPerUsd,
          route: {
            id: 'stub-route-hue-to-hoi-an',
            slug: SLUG,
            name: 'Hue to Hoi An private car',
            origin: { id: 'place-hue', name: 'Hue', nameEn: 'Hue', isAirport: false },
            destination: { id: 'place-hoi-an', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false },
            distanceKm: 120,
            durationMinutes: 180,
            prices: [
              { vehicleType: 'seat-4', vnd: 1_200_000 },
              { vehicleType: 'seat-7', vnd: 1_313_000 },
            ],
            coverImage: null,
            alternates: [{ locale, slug: SLUG }],
            seoTitle: 'Hue to Hoi An Private Car with Driver',
            seoDescription: 'Hue to Hoi An by private car.',
            intro: null,
            included: [],
            excluded: [],
            stops: [],
            airportPickup: null,
          },
        };
}

test.describe('AC22, AC24 and AC25 on a stub api @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: SETTINGS });
    api.setRouteMode({ kind: 'hang' });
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

  /** Waits until the page shows these price cards, as the web reads the api again after the webhook. */
  async function expectCards(page: Page, path: string, cards: string[][]): Promise<void> {
    await expect
      .poll(
        async () => {
          const response = await page.goto(`${WEB_URL}${path}`);
          if (response?.status() !== 200) return [[`status ${response?.status()}`]];
          return priceCards(page);
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toEqual(cards);
  }

  test('NFR3 answers 500 with noindex while the web has never read the route', async ({ page }) => {
    const response = await page.request.get(`${WEB_URL}/en/routes/${SLUG}`);

    expect(response.status()).toBe(500);
    expect(await response.text()).toMatch(/<meta name="robots" content="[^"]*noindex/);
  });

  test('AC25 with no exchange rate in the admin, the route page shows VND only, and no USD price at all', async ({
    page,
  }) => {
    api?.setRouteMode({ kind: 'answer', bodyOf: routeDetail(null) });
    await revalidateRoutes(page);

    await expectCards(page, `/en/routes/${SLUG}`, [
      ['4 seats', '1,200,000 VND', 'Fits up to 3 passengers'],
      ['7 seats', '1,313,000 VND', 'Fits up to 6 passengers'],
    ]);
    expect(plain(await fromPrice(page).innerText())).toBe('from 1,200,000 VND per car');
    await expect(page.getByRole('main')).not.toContainText('$');
  });

  test('AC24 with the rate of 26,000 VND, 1,200,000 VND is about $46 and 1,313,000 VND about $51', async ({
    page,
  }) => {
    api?.setRouteMode({ kind: 'answer', bodyOf: routeDetail(26_000) });
    await revalidateRoutes(page);

    await expectCards(page, `/en/routes/${SLUG}`, [
      ['4 seats', '1,200,000 VND', '~$46', 'Fits up to 3 passengers'],
      ['7 seats', '1,313,000 VND', '~$51', 'Fits up to 6 passengers'],
    ]);
    expect(plain(await fromPrice(page).innerText())).toBe('from 1,200,000 VND ~$46 per car');
  });

  test('AC22 when the api stops answering, the route page answers 200 with the last page the web read', async ({
    page,
  }) => {
    api?.setRouteMode({ kind: 'answer', bodyOf: routeDetail(26_000) });
    await revalidateRoutes(page);
    await expectCards(page, `/en/routes/${SLUG}`, [
      ['4 seats', '1,200,000 VND', '~$46', 'Fits up to 3 passengers'],
      ['7 seats', '1,313,000 VND', '~$51', 'Fits up to 6 passengers'],
    ]);

    api?.setRouteMode({ kind: 'hang' });
    await revalidateRoutes(page);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await page.goto(`${WEB_URL}/en/routes/${SLUG}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hue to Hoi An private car');
      expect(await priceCards(page)).toEqual([
        ['4 seats', '1,200,000 VND', '~$46', 'Fits up to 3 passengers'],
        ['7 seats', '1,313,000 VND', '~$51', 'Fits up to 6 passengers'],
      ]);
    }
  });
});
