import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import { collectErrors } from './support/engines';
import { test } from './support/fixtures';
import { htmlOf } from './support/html';
import { sidewaysScroll } from './support/price-layout';
import { ROUTE_SLUGS, routeDetailOf, routeListOf, STUB_SETTINGS } from './support/route-data';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-140 (Story PCAR-147). The middle of a route page (USR-ROUT02.9–.15): a card per car with a price, with the
// people it fits, and "Book by chat" from 900 px (AC12); one frame with what the price includes and does not (AC13); and
// the airport pickup in three numbered steps (AC14). How the prices fit their cards at every width is AC3, in
// vnd-prices.spec.ts.
//
// It runs on the production build, on a stub api with the data of support/route-data.ts: hence the tag @local.

const PORTS = STUB_SITE_PORTS.routePrices;
const WEB_URL = `http://localhost:${PORTS.web}`;

const section = (page: Page, id: string): Locator => page.locator(`section#${id}`);

/** The text of an element, with every space as a plain one. */
const plain = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
}

/** Where each element of a locator lies on the screen. */
const boxesOf = (locator: Locator): Promise<Box[]> =>
  locator.evaluateAll((elements) =>
    elements.map((element) => {
      const { left, top, right, bottom, width } = element.getBoundingClientRect();
      return { left, top, right, bottom, width };
    }),
  );

/** Whether each box is at the height of the first one, or under the one before it. */
const isRow = (boxes: readonly Box[]) =>
  boxes.every((box, index) => index === 0 || box.left >= boxes[index - 1]!.right);
const isColumn = (boxes: readonly Box[]) =>
  boxes.every((box, index) => index === 0 || box.top >= boxes[index - 1]!.bottom - 0.5);

const typeOf = (locator: Locator) =>
  locator.evaluate((element) => {
    const { fontSize, fontWeight, lineHeight } = getComputedStyle(element);
    return `${fontSize} ${fontWeight} ${lineHeight}`;
  });

test.describe('the prices, what they include and the airport pickup on a stub api @local', () => {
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
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  async function open(page: Page, slug: string, width: number, locale = 'en'): Promise<void> {
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto(`${WEB_URL}/${locale}/routes/${slug}`);
    expect(response?.status()).toBe(200);
    await page.evaluate(() => document.fonts.ready);
  }

  /** The price cards of the page, one line per part. */
  const cardsOf = async (page: Page) =>
    (
      await section(page, 'prices')
        .locator('.ld-price-card')
        .evaluateAll((cards) =>
          cards.map((card) => Array.from(card.children, (part) => part.textContent)),
        )
    ).map((parts) => parts.map(plain));

  test('AC12 the note is a chip right under the H2, and each car has its price, USD under it, and the people it fits', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await open(page, ROUTE_SLUGS.full, 1440);

    const prices = section(page, 'prices');
    await expect(prices.getByRole('heading', { level: 2 })).toHaveText(
      'Prices: Da Nang Airport to Hoi An',
    );
    const [title] = await boxesOf(prices.getByRole('heading', { level: 2 }));
    const chip = prices.getByText('Price per car, not per person.', { exact: true });
    const [note] = await boxesOf(chip);
    expect(Math.round(note!.top - title!.bottom)).toBe(12);
    await expect(chip).toHaveClass(/ld-chip/);

    expect(await cardsOf(page)).toEqual([
      ['4 seats', '1,300,000 VND', '~$50', 'Fits up to 3 passengers'],
      ['7 seats', '1,600,000 VND', '~$62', 'Fits up to 6 passengers'],
    ]);
    const cards = prices.locator('.ld-price-card');
    for (const [index, people] of [3, 6].entries()) {
      const icons = cards.nth(index).locator('> :first-child [data-icon="user"]');
      await expect(icons).toHaveCount(people);
      // In the corner of the card, each 14 px wide, and out of the accessibility tree.
      const [first, last] = [(await boxesOf(icons.first()))[0]!, (await boxesOf(icons.last()))[0]!];
      const [card] = await boxesOf(cards.nth(index));
      expect(Math.round(first.width)).toBe(14);
      expect(Math.round(card!.right - last.right)).toBe(25);
      expect(
        await icons.evaluateAll((all) => all.every((icon) => icon.closest('[aria-hidden="true"]'))),
      ).toBe(true);
      // A line between the price and the passengers.
      expect(
        await cards
          .nth(index)
          .locator('.ld-price-card__fits')
          .evaluate((fits) => getComputedStyle(fits).borderTopWidth),
      ).toBe('1px');
    }
    expect(errors).toEqual([]);
  });

  test('AC12 the cards are at most 380 px wide, in one column below 600 px and side by side from 600 px', async ({
    page,
  }) => {
    for (const [width, sideBySide] of [
      [320, false],
      [390, false],
      [599, false],
      [600, true],
      [900, true],
      [1440, true],
    ] as const) {
      await open(page, ROUTE_SLUGS.full, width);
      const cards = await boxesOf(section(page, 'prices').locator('.ld-price-card'));
      expect(cards, `${width} px`).toHaveLength(2);
      expect(isRow(cards), `side by side at ${width} px`).toBe(sideBySide);
      expect(isColumn(cards), `one column at ${width} px`).toBe(!sideBySide);
      for (const card of cards) expect(card.width).toBeLessThanOrEqual(380);
      const gap = sideBySide ? cards[1]!.left - cards[0]!.right : cards[1]!.top - cards[0]!.bottom;
      expect(Math.round(gap)).toBe(24);
      expect(await sidewaysScroll(page)).toBe(0);
    }
  });

  test('AC12 the price is 26/32 below 900 px and 32/38 from 900 px', async ({ page }) => {
    const price = section(page, 'prices').locator('.ld-price-card__vnd').first();
    for (const [width, type] of [
      [390, '26px 800 32px'],
      [899, '26px 800 32px'],
      [900, '32px 800 38px'],
    ] as const) {
      await open(page, ROUTE_SLUGS.full, width);
      expect(await typeOf(price), `${width} px`).toBe(type);
    }
  });

  test('AC12 "Book by chat" and its buttons are there from 900 px only', async ({ page }) => {
    await open(page, ROUTE_SLUGS.full, 900);
    const prices = section(page, 'prices');
    await expect(prices.getByText('Book by chat', { exact: true })).toBeVisible();
    await expect(prices.getByRole('link')).toHaveText(['WhatsApp', 'Call']);

    for (const width of [899, 390]) {
      await open(page, ROUTE_SLUGS.full, width);
      await expect(prices.getByText('Book by chat', { exact: true })).toBeHidden();
      await expect(prices.getByRole('link')).toHaveCount(0);
    }
  });

  test('AC12 with one price and no exchange rate, there is one card of the same width, on the left, with no USD', async ({
    page,
  }) => {
    await open(page, ROUTE_SLUGS.full, 1440);
    const [first] = await boxesOf(section(page, 'prices').locator('.ld-price-card'));

    await open(page, ROUTE_SLUGS.sparse, 1440);
    expect(await cardsOf(page)).toEqual([['4 seats', '1,100,000 VND', 'Fits up to 3 passengers']]);
    const alone = await boxesOf(section(page, 'prices').locator('ul:has(> .ld-price-card) > *'));
    expect(alone).toHaveLength(1);
    expect([alone[0]!.left, alone[0]!.width]).toEqual([first!.left, first!.width]);
    await expect(section(page, 'prices')).not.toContainText('$');
  });

  test('AC12 the chip takes two lines in Japanese at 360 px, and the page does not scroll sideways', async ({
    page,
  }) => {
    await open(page, ROUTE_SLUGS.full, 360, 'ja');

    const chip = section(page, 'prices').getByText('料金は1人あたりではなく、1台あたりです。');
    const [box] = await boxesOf(chip);
    expect(box!.right).toBeLessThanOrEqual(360 - 16);
    expect(await chip.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await sidewaysScroll(page)).toBe(0);
  });

  test('AC13 both lists are in one frame, a line between them: two columns from 600 px, one over the other below', async ({
    page,
  }) => {
    const included = section(page, 'included');
    const frame = included.locator('.ld-checklist');
    for (const [width, sideBySide] of [
      [390, false],
      [599, false],
      [600, true],
      [1440, true],
    ] as const) {
      await open(page, ROUTE_SLUGS.full, width);
      await expect(frame).toHaveCount(1);
      await expect(included.getByRole('heading', { level: 3 })).toHaveText([
        'Included',
        'Not included',
      ]);
      const columns = await boxesOf(frame.locator('> *'));
      expect(isRow(columns), `side by side at ${width} px`).toBe(sideBySide);
      expect(isColumn(columns), `stacked at ${width} px`).toBe(!sideBySide);

      // The line is the edge of the second column, which reaches both edges of the frame.
      const line = await frame.locator('> :last-child').evaluate((column) => {
        const { borderLeftWidth, borderTopWidth } = getComputedStyle(column);
        return { borderLeftWidth, borderTopWidth };
      });
      expect(line).toEqual(
        sideBySide
          ? { borderLeftWidth: '1px', borderTopWidth: '0px' }
          : { borderLeftWidth: '0px', borderTopWidth: '1px' },
      );
      const [outer] = await boxesOf(frame);
      const second = columns[1]!;
      expect(Math.round(outer!.bottom - second.bottom)).toBe(1);
      expect(Math.round(outer!.right - second.right)).toBe(1);
      expect(
        Math.round(sideBySide ? second.top - outer!.top : second.left - outer!.left),
        `the line reaches the edge at ${width} px`,
      ).toBe(1);
    }
  });

  test('AC13 each line included has a ✓ and each line not included a ✗', async ({ page }) => {
    await open(page, ROUTE_SLUGS.full, 390);

    const lines = await section(page, 'included')
      .getByRole('listitem')
      .evaluateAll((items) =>
        items.map((item) => `${item.querySelector('svg')?.dataset.icon} ${item.textContent}`),
      );
    expect(lines).toEqual([
      'check Fuel and driver',
      'check Tolls and parking fees',
      'check Bottled water',
      'x Entrance tickets',
      'x Meals',
    ]);
  });

  for (const [slug, title] of [
    [ROUTE_SLUGS.includedOnly, 'Included'],
    [ROUTE_SLUGS.excludedOnly, 'Not included'],
  ] as const) {
    test(`AC13 with a list empty, the frame has the column "${title}" alone, as wide as the frame`, async ({
      page,
    }) => {
      for (const width of [390, 1440]) {
        await open(page, slug, width);

        const included = section(page, 'included');
        await expect(included.getByRole('heading', { level: 3 })).toHaveText([title]);
        const columns = await boxesOf(included.locator('.ld-checklist > *'));
        const [frame] = await boxesOf(included.locator('.ld-checklist'));
        expect(columns).toHaveLength(1);
        expect(Math.round(frame!.width - columns[0]!.width)).toBe(2);
      }
    });
  }

  test('AC13 with both lists empty, there is no such block', async ({ page }) => {
    await open(page, ROUTE_SLUGS.hueToHoiAn, 1440);

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(section(page, 'included')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: "What's included" })).toHaveCount(0);
  });

  test('AC14 the pickup has three steps in order, each with its number, its title and the text of the admin', async ({
    page,
  }) => {
    await open(page, ROUTE_SLUGS.full, 1440);

    const airport = section(page, 'airport');
    await expect(airport.getByRole('heading', { level: 2 })).toHaveText(
      'Pickup at Da Nang Airport',
    );
    // What a screen reader gets: the order from the list, no number of the page and no "Step n".
    await expect(airport.getByRole('list')).toMatchAriaSnapshot(`
      - list:
        - listitem:
          - heading "Where your driver waits" [level=3]
          - paragraph: Your driver waits at the arrivals exit with your name on a sign.
        - listitem:
          - heading "How long we wait" [level=3]
          - paragraph: We wait free of charge for up to 60 minutes after you land.
        - listitem:
          - heading "If your flight is late" [level=3]
          - paragraph: We follow your flight number, so we wait at no extra cost.
    `);
    const numbers = airport.locator('ol > li > [aria-hidden="true"]');
    await expect(numbers).toHaveText(['1', '2', '3']);
    await expect(airport).not.toContainText(/step/i);
    expect(
      await numbers.first().evaluate((number) => {
        const { width, height, borderRadius } = getComputedStyle(number);
        return { width, height, round: Number.parseFloat(borderRadius) >= 24 };
      }),
    ).toEqual({ width: '48px', height: '48px', round: true });
  });

  test('AC14 the steps stand in three columns from 900 px, and one under the other below, the number beside the text', async ({
    page,
  }) => {
    for (const [width, columns] of [
      [390, false],
      [899, false],
      [900, true],
      [1440, true],
    ] as const) {
      await open(page, ROUTE_SLUGS.full, width);

      const airport = section(page, 'airport');
      const steps = await boxesOf(airport.locator('ol > li'));
      expect(isRow(steps), `three columns at ${width} px`).toBe(columns);
      expect(isColumn(steps), `stacked at ${width} px`).toBe(!columns);
      const [number] = await boxesOf(airport.locator('ol > li > [aria-hidden="true"]').first());
      const [title] = await boxesOf(airport.getByRole('heading', { level: 3 }).first());
      if (columns) expect(title!.top).toBeGreaterThan(number!.bottom);
      else expect(Math.round(title!.left - number!.right)).toBe(16);
      expect(await sidewaysScroll(page)).toBe(0);
    }
  });

  test('AC14 no language has a word for "Step 1" before the title of a step', async ({ page }) => {
    for (const locale of ['en', 'vi', 'fr', 'ja', 'ko', 'zh']) {
      await open(page, ROUTE_SLUGS.full, 390, locale);

      const steps = section(page, 'airport').locator('ol > li');
      await expect(steps).toHaveCount(3);
      const parts = await steps.evaluateAll((items) =>
        items.map((item) => Array.from(item.children, (part) => part.tagName)),
      );
      expect(parts, locale).toEqual([1, 2, 3].map(() => ['SPAN', 'H3', 'P']));
    }
  });

  for (const [name, slug] of [
    ['a route from an airport with no pickup text', ROUTE_SLUGS.eightDigits],
    ['a route from a place that is not an airport', ROUTE_SLUGS.hueToHoiAn],
    ['a route to an airport', ROUTE_SLUGS.toAirport],
  ] as const) {
    test(`AC14 ${name} has no pickup block`, async ({ page }) => {
      await open(page, slug, 1440);

      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(section(page, 'airport')).toHaveCount(0);
      await expect(page.getByRole('heading', { name: /^Pickup at/ })).toHaveCount(0);
    });
  }

  test('AC12 AC13 AC14 the three blocks are in the HTML of the server, in the order of the page', async ({
    request,
  }) => {
    const { html } = await htmlOf(request, `${WEB_URL}/en/routes/${ROUTE_SLUGS.full}`);

    // The JSON-LD, above the page, has some of these words too.
    const from = html.indexOf('id="prices"');
    expect(from).toBeGreaterThan(-1);
    const places = [
      'Price per car, not per person.',
      'Fits up to 6 passengers',
      'id="included"',
      'Entrance tickets',
      'id="airport"',
      'If your flight is late',
      'id="stops"',
    ].map((part) => html.indexOf(part, from));
    expect(places.every((at) => at > -1)).toBe(true);
    expect(places).toEqual(places.toSorted((a, b) => a - b));
  });
});
