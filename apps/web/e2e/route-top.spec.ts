import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import { collectErrors } from './support/engines';
import { test } from './support/fixtures';
import { stubPhotos } from './support/journey-data';
import { pricesOf, sidewaysScroll } from './support/price-layout';
import { ROUTE_SLUGS, routeDetailOf, routeListOf, STUB_SETTINGS } from './support/route-data';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-140 (Story PCAR-146). The top of a route page (USR-ROUT02.2–.7): the first screen of a phone (AC5), the
// floating plate of a desktop (AC6), the line of the route with a dot per stop (AC7), and a route with no exchange rate
// or no cover (AC8).
//
// Tagged @local: the pages run on a web of their own, on a stub api with the data of support/route-data.ts.

const PORTS = STUB_SITE_PORTS.routeTop;
const WEB_URL = `http://localhost:${PORTS.web}`;
const LOCALES = ['en', 'vi', 'fr', 'ja', 'ko', 'zh'] as const;
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** The route with every block has a cover here; no other route of the stub has one. */
function detailOf(locale: string, slug: string) {
  const page = routeDetailOf(locale, slug);
  if (page === null || slug !== ROUTE_SLUGS.full) return page;
  const coverImage = { key: '4'.repeat(32), width: 1200, height: 800 };
  return { ...page, route: { ...page.route, coverImage } };
}

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error(`not on the page: ${locator.toString()}`);
  return { left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height };
}

const middleOf = ({ top, bottom }: Box) => (top + bottom) / 2;

/** The parts of the top of the page, by their place in the HTML: the classes of a CSS module have no fixed name. */
function topOf(page: Page) {
  const title = page.getByRole('heading', { level: 1 });
  const plate = title.locator('..');
  const line = plate.locator('div[aria-hidden="true"]');
  return {
    title,
    plate,
    /** The cover, or the ld-photo placeholder. */
    cover: plate.locator('xpath=preceding-sibling::*[1]'),
    back: plate.getByRole('link'),
    from: title.locator('xpath=following-sibling::p[1]'),
    line,
    /** The origin, the dashed line, the destination. */
    lineParts: line.locator('> *'),
    dots: line.locator('> :nth-child(2) > *'),
    facts: line.locator('xpath=following-sibling::p[1]'),
    chips: plate.getByRole('listitem'),
  };
}

/** The text of an element, each run of spaces one plain space. */
async function textOf(locator: Locator): Promise<string> {
  return (await locator.innerText()).replace(/\s+/g, ' ').trim();
}

test.describe('the top of a route page @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;
  let webDir = '';

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: STUB_SETTINGS });
    api.setRouteListMode({ kind: 'answer', bodyOf: routeListOf });
    api.setRouteMode({ kind: 'answer', bodyOf: detailOf });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS);
  });

  test.beforeEach(async ({ page }) => {
    await stubPhotos(page, webDir);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  async function open(page: Page, slug: string, locale = 'en'): Promise<void> {
    const response = await page.goto(`${WEB_URL}/${locale}/routes/${slug}`);
    expect(response?.status()).toBe(200);
    await page.evaluate(() => document.fonts.ready);
  }

  test('AC5 the first screen of a phone has the cover, the link, the one H1, the "from" price, the line and the facts', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.setViewportSize(PHONE);
    await open(page, ROUTE_SLUGS.full);
    const top = topOf(page);

    await expect(top.cover).toHaveAttribute(
      'alt',
      'Private car route from Da Nang Airport to Hoi An',
    );
    expect(await boxOf(top.cover)).toEqual({ left: 0, top: 0, right: 390, bottom: 340 });
    expect(await boxOf(top.plate)).toMatchObject({ left: 0, top: 316, right: 390 });
    await expect(top.plate).toHaveCSS('border-radius', '28px 28px 0px 0px');

    await expect(top.back).toHaveText('All routes');
    await expect(top.back).toHaveAttribute('href', '/en/routes');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(top.title).toHaveText('Da Nang Airport to Hoi An private car');
    expect(await textOf(top.from)).toBe('from 1,300,000 VND ~$50 per car');
    await expect(top.from.getByText('~$50', { exact: true })).toHaveAttribute(
      'aria-label',
      'about 50 US dollars',
    );
    expect(await textOf(top.facts)).toBe('≈ 50 minutes 35 km');

    // Each part under the one before it, and the last one above the contact bar.
    const parts = [top.back, top.title, top.from, top.line, top.facts];
    let above = 316;
    for (const part of parts) {
      const box = await boxOf(part);
      expect(box.top).toBeGreaterThanOrEqual(above);
      above = box.bottom;
    }
    const bar = await boxOf(page.locator('.ld-contactbar'));
    expect(bar.bottom).toBe(PHONE.height);
    expect(above).toBeLessThan(bar.top);
    // The link is easy to tap.
    const back = await boxOf(top.back);
    expect(back.bottom - back.top).toBeGreaterThanOrEqual(44);
    expect(errors).toEqual([]);
  });

  test('AC5 the cover is the one image that loads first', async ({ page }) => {
    await open(page, ROUTE_SLUGS.full);

    const first = page.locator('img[fetchpriority="high"]');
    await expect(first).toHaveCount(1);
    await expect(first).toHaveAttribute('alt', 'Private car route from Da Nang Airport to Hoi An');
    await expect(first).toHaveAttribute('sizes', '(min-width: 900px) 80vw, 100vw');
  });

  test('AC5 the longest names and price still fit the first screen of a phone, in every language', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    for (const locale of LOCALES) {
      await open(page, ROUTE_SLUGS.longNames, locale);
      const bar = await boxOf(page.locator('.ld-contactbar'));
      expect((await boxOf(topOf(page).facts)).bottom, locale).toBeLessThan(bar.top);
    }
  });

  test('AC6 at 1440 px, the plate is a card over the cover by 120 px, the price on its right', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, ROUTE_SLUGS.full);
    const top = topOf(page);

    expect(await boxOf(top.cover)).toEqual({ left: 0, top: 0, right: 1440, bottom: 560 });
    const plate = await boxOf(top.plate);
    expect(plate).toMatchObject({ left: 152, top: 440, right: 1288 });
    await expect(top.plate).toHaveCSS('border-radius', '28px');
    await expect(top.plate).not.toHaveCSS('box-shadow', 'none');

    // On the left, one under the other.
    await expect(top.chips).toHaveText(['4 seats', '7 seats', 'Airport pickup']);
    const from = await boxOf(top.from);
    let above = plate.top;
    for (const part of [top.back, top.title, top.line, top.facts, top.chips.first()]) {
      const box = await boxOf(part);
      expect(box.left).toBe(plate.left + 48);
      expect(box.right).toBeLessThan(from.left);
      expect(box.top).toBeGreaterThanOrEqual(above);
      above = box.bottom;
    }

    // On the right, one under the other and aligned right.
    const lines = await Promise.all((await top.from.locator('> span').all()).map(boxOf));
    expect(await top.from.locator('> span').allInnerTexts()).toEqual([
      'from',
      '1,300,000\u00a0VND',
      '~$50 per car',
    ]);
    for (const [index, line] of lines.entries()) {
      expect(line.right).toBeCloseTo(plate.right - 48, 0);
      if (index > 0) expect(line.top).toBeGreaterThanOrEqual(lines[index - 1]!.bottom);
    }
    await expect(top.title).toHaveCSS('font-size', '56px');
  });

  test('AC6 from 900 px, the plate is level with the content of the blocks under it', async ({
    page,
  }) => {
    for (const [width, left] of [
      [900, 32],
      [1200, 32],
      [1264, 64],
      [1440, 152],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, ROUTE_SLUGS.full);

      const plate = await boxOf(topOf(page).plate);
      expect([plate.left, plate.right], `at ${width} px`).toEqual([left, width - left]);
      const journey = await boxOf(page.locator('#stops ol').locator('..'));
      expect(journey.right, `at ${width} px`).toBe(plate.right);
    }
  });

  test('AC7 the line has the origin, a dot for each of the 3 stops and the destination, in one row, for the eye only', async ({
    page,
  }) => {
    for (const viewport of [PHONE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await open(page, ROUTE_SLUGS.full);
      const top = topOf(page);

      await expect(top.lineParts).toHaveText(['Da Nang Airport', '', 'Hoi An']);
      await expect(top.dots).toHaveCount(3);
      const [from, track, to] = await Promise.all((await top.lineParts.all()).map(boxOf));
      expect(from!.right).toBeLessThan(track!.left);
      expect(track!.right).toBeLessThan(to!.left);
      for (const part of [from!, to!]) expect(middleOf(part)).toBeCloseTo(middleOf(track!), 0);
      const dots = await Promise.all((await top.dots.all()).map(boxOf));
      for (const dot of dots) expect(dot.right - dot.left).toBe(10);
      // Assistive technology gets the name of a place from the H1 and the summary, not from the line.
      const tree = await top.plate.ariaSnapshot();
      expect(tree).toContain('Da Nang Airport to Hoi An private car');
      expect(tree.match(/Hoi An/g)).toHaveLength(1);
    }
  });

  test('AC7 the line of a route with no stop has no dot', async ({ page }) => {
    await open(page, ROUTE_SLUGS.hueToHoiAn);

    await expect(topOf(page).lineParts).toHaveText(['Hue', '', 'Hoi An']);
    await expect(topOf(page).dots).toHaveCount(0);
  });

  test('AC7 with 20 stops and long names, the line stays in one row, whole, and the page does not scroll sideways', async ({
    page,
  }) => {
    for (const width of [320, 390, 600, 900, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const locale of LOCALES) {
        const at = `/${locale} at ${width} px`;
        await open(page, ROUTE_SLUGS.longNames, locale);
        const top = topOf(page);

        expect(await sidewaysScroll(page), at).toBeLessThanOrEqual(0);
        const line = await boxOf(top.line);
        const [from, track, to] = await Promise.all((await top.lineParts.all()).map(boxOf));
        expect(from!.left, at).toBeGreaterThanOrEqual(line.left);
        expect(track!.left - from!.right, at).toBeCloseTo(12, 0);
        expect(to!.left - track!.right, at).toBeCloseTo(12, 0);
        expect(to!.right, at).toBeLessThanOrEqual(line.right + 0.5);
        // No name is cut, and no dot touches the next.
        const cut = await top.lineParts.evaluateAll((parts) =>
          parts.filter((part) => part.scrollWidth > part.clientWidth + 1).map((p) => p.textContent),
        );
        expect(cut, at).toEqual([]);
        const dots = await Promise.all((await top.dots.all()).map(boxOf));
        expect(dots, at).toHaveLength(20);
        for (const [index, dot] of dots.slice(1).entries()) {
          expect(dot.left - dots[index]!.right, at).toBeGreaterThanOrEqual(1.9);
        }
      }
    }
  });

  test('AC8 with no exchange rate, the "from" price is in VND only, still "per car"', async ({
    page,
  }) => {
    for (const viewport of [PHONE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await open(page, ROUTE_SLUGS.sparse);

      expect(await textOf(topOf(page).from)).toBe('from 1,100,000 VND per car');
      await expect(page.getByRole('main')).not.toContainText('$');
      await expect(topOf(page).chips).toHaveText(['4 seats']);
    }
  });

  test('AC8 with no cover, the ld-photo placeholder takes its place, as tall, and no image is broken', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    for (const [viewport, height] of [
      [PHONE, 340],
      [DESKTOP, 560],
    ] as const) {
      await page.setViewportSize(viewport);
      await open(page, ROUTE_SLUGS.sparse);
      const { cover } = topOf(page);

      expect(await boxOf(cover)).toEqual({
        left: 0,
        top: 0,
        right: viewport.width,
        bottom: height,
      });
      await expect(cover).toHaveAttribute('aria-hidden', 'true');
      expect(await cover.evaluate((box) => getComputedStyle(box).backgroundImage)).toContain(
        'gradient',
      );
      await expect(page.getByRole('main').locator('img')).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });

  test('AC3 a "from" price of eight digits is whole in its chip and its column, in every language', async ({
    page,
  }) => {
    for (const width of [390, 600, 900, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const locale of LOCALES) {
        await open(page, ROUTE_SLUGS.longNames, locale);

        const [from] = await pricesOf(page);
        expect(from, `/${locale} at ${width} px`).toMatchObject({
          unitUnder: false,
          numberWhole: true,
          outOf: [],
          over: '',
        });
      }
    }
  });
});
