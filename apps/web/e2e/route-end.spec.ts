import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import {
  channelButtonsOf,
  clickChat,
  clicksPreventedOf,
  leadsOf,
  openHydrated,
  recordClicks,
  stubChats,
} from './support/chats';
import { CHANNEL_NAMES } from './support/contact';
import { collectErrors } from './support/engines';
import { test } from './support/fixtures';
import { headingsOf, htmlOf } from './support/html';
import { pricesOf, sidewaysScroll } from './support/price-layout';
import {
  bothCars,
  ROUTE_SLUGS,
  routeDetailOf,
  routeListOf,
  STUB_SETTINGS,
  VND_PER_USD,
} from './support/route-data';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-140 (Story PCAR-148). The end of a route page as the new design draws it (USR-ROUT02.17–.21): the card of the
// way back, one link (AC19); the white cards of at most 3 other routes from the same origin, three columns from 900 px
// and a row that scrolls sideways below (AC20); and the call to action, whose chat buttons wrap in a group of 420 px at
// most on the right from 900 px, with the contact bar never over the end of the page (AC21). The pages that share these
// components keep their look (AC24). The same end on the seed of the api, with photos, is route-page-end.spec.ts; the
// width of its prices, AC3, is vnd-prices.spec.ts.
//
// Tagged @local: the pages run on a web of their own, on a stub api with the data of support/route-data.ts.

const PORTS = STUB_SITE_PORTS.routeEnd;
const WEB_URL = `http://localhost:${PORTS.web}`;
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** Every channel, in the order of the design: more buttons than one line of 420 px takes. */
const CHANNELS = [...CHANNEL_NAMES];
const SETTINGS = {
  ...STUB_SETTINGS,
  contactChannels: {
    ...STUB_SETTINGS.contactChannels,
    zalo: '15555550101',
    messenger: 'lanterndrivers.test',
    kakaotalk: 'lanterndrivers.test',
    line: 'lanterndrivers.test',
    wechat: 'lanterndrivers.test',
  },
};

/** One hourly package, so that the list of day trips has its link to the hourly car hire. */
const HOURLY_PACKAGES = {
  vndPerUsd: VND_PER_USD,
  packages: [
    {
      id: 'stub-package',
      hours: 4,
      kmLimit: 50,
      prices: bothCars(800_000, 1_000_000).map((price) => ({
        ...price,
        extraHourVnd: 150_000,
        extraKmVnd: 8_000,
      })),
    },
  ],
};

const pathOf = (slug: string, locale = 'en') => `/${locale}/routes/${slug}`;

/** The card of the way back (USR-ROUT02.17). */
const returnTrip = (page: Page): Locator =>
  page
    .getByRole('main')
    .getByRole('link')
    .filter({ has: page.getByText('Return trip', { exact: true }) });

/** The section of the other routes (USR-ROUT02.18), and its cards. */
const moreRoutes = (page: Page): Locator => page.locator('#more');
const cardsOf = (page: Page): Locator => moreRoutes(page).getByRole('article');

/** The call to action (USR-ROUT02.19). */
const callToAction = (page: Page): Locator =>
  page.getByRole('region', { name: 'Ready to book? Message us.', exact: true });

const boxOf = async (locator: Locator) => (await locator.boundingBox())!;

/** The size, weight and line height of the text of an element. */
const typeOf = (locator: Locator) =>
  locator.evaluate((element) => {
    const { fontSize, fontWeight, lineHeight } = getComputedStyle(element);
    return `${fontSize} ${fontWeight} ${lineHeight}`;
  });

/** The colour of a token on this page, as computed styles write it. */
const tokenColour = (page: Page, token: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = `var(${name})`;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, token);

const styleOf = (locator: Locator, property: string) =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

test.describe('the end of a route page on a stub api @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: SETTINGS });
    api.setRouteListMode({ kind: 'answer', bodyOf: routeListOf });
    api.setRouteMode({ kind: 'answer', bodyOf: routeDetailOf });
    api.setHourlyPackagesMode({ kind: 'answer', body: HOURLY_PACKAGES });
    await buildWeb(webDir);
    // The fake ID of project.yaml, so that a click on a channel sends its generate_lead to the data layer.
    web = await startWeb(webDir, PORTS, { GA4_MEASUREMENT_ID: 'G-TEST000000' });
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  async function open(page: Page, path: string): Promise<void> {
    const response = await page.goto(`${WEB_URL}${path}`);
    expect(response?.status(), path).toBe(200);
  }

  test('AC19 the way back is one card with "Return trip", the name of that route and an arrow, in the HTML of the server', async ({
    page,
    request,
  }) => {
    const errors = collectErrors(page);
    await open(page, pathOf(ROUTE_SLUGS.full));

    const card = returnTrip(page);
    await expect(card).toHaveCount(1);
    await expect(card).toHaveText('Return trip Hoi An to Da Nang Airport private car');
    await expect(card).toHaveAttribute('href', pathOf(ROUTE_SLUGS.wayBack));
    const eyebrow = card.getByText('Return trip', { exact: true });
    expect(await typeOf(eyebrow)).toBe('13px 700 18px');
    expect(await styleOf(eyebrow, 'text-transform')).toBe('none');
    const name = card.getByText('Hoi An to Da Nang Airport private car', { exact: true });
    expect(await typeOf(name)).toBe('18px 700 24px');
    const [cardBox, nameBox, arrow] = await Promise.all(
      [card, name, card.locator('[data-icon="arrow-right"]')].map(boxOf),
    );
    expect(arrow!.width).toBe(20);
    expect(arrow!.x).toBeGreaterThan(nameBox!.x + nameBox!.width);
    // Padding of 24px and a border of 1px.
    expect(cardBox!.x + cardBox!.width - (arrow!.x + arrow!.width)).toBeCloseTo(25, 0);

    const { html } = await htmlOf(request, `${WEB_URL}${pathOf(ROUTE_SLUGS.full)}`);
    expect(html).toContain('Hoi An to Da Nang Airport private car');
    expect(errors).toEqual([]);
  });

  for (const [where, x, y] of [
    ['its top left corner', 0.01, 0.1],
    ['its middle', 0.5, 0.5],
    ['its arrow', 0.975, 0.5],
    ['its bottom right corner', 0.99, 0.9],
  ] as const) {
    test(`AC19 a click on ${where} opens the page of the way back`, async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await open(page, pathOf(ROUTE_SLUGS.full));

      const { width, height } = await boxOf(returnTrip(page));
      await returnTrip(page).click({ position: { x: width * x, y: height * y } });

      await expect(page).toHaveURL(`${WEB_URL}${pathOf(ROUTE_SLUGS.wayBack)}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Hoi An to Da Nang Airport private car',
      );
    });
  }

  test('AC19 the card is one tab stop with a focus ring round it, and its border turns blue under the mouse', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, pathOf(ROUTE_SLUGS.full));
    const card = returnTrip(page);
    const blue = await tokenColour(page, '--blue-text');

    expect(await styleOf(card, 'border-top-color')).toBe(await tokenColour(page, '--line'));
    expect(await styleOf(card, 'box-shadow')).toBe('none');
    await card.hover();
    await expect.poll(() => styleOf(card, 'border-top-color')).toBe(blue);

    // From the last chat button beside the prices: the stops have no link.
    await page.locator('#more').getByRole('link').first().focus();
    await page.keyboard.press('Shift+Tab');
    await expect(card).toBeFocused();
    expect(await styleOf(card, 'box-shadow')).not.toBe('none');
    await page.keyboard.press('Shift+Tab');
    await expect(card).not.toBeFocused();
    expect(await card.locator('a, button, [tabindex]').count()).toBe(0);
    await page.keyboard.press('Tab');
    await expect(card).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(cardsOf(page).first().getByRole('link')).toBeFocused();
  });

  test('AC19 there is no card when the way back does not show in the language', async ({
    page,
  }) => {
    await open(page, pathOf(ROUTE_SLUGS.hueToHoiAn));

    await expect(page.getByText('Return trip', { exact: true })).toHaveCount(0);
  });

  test('AC20 has the white card of 3 other routes from the airport: name, time, distance and the price of each car', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await open(page, pathOf(ROUTE_SLUGS.full));

    const section = page.getByRole('region', {
      name: 'More routes from Da Nang Airport',
      exact: true,
    });
    await expect(section).toHaveAttribute('id', 'more');
    await expect(section.getByRole('heading', { level: 3 })).toHaveText([
      'Da Nang Airport → Hue',
      'Da Nang Airport → Da Nang',
      'Da Nang Airport → Lang Co',
    ]);
    const texts = await cardsOf(page).evaluateAll((cards) =>
      cards.map((card) =>
        [...card.querySelectorAll('p > span, dt, dd')].map((part) => part.textContent),
      ),
    );
    expect(texts).toEqual([
      [
        '≈ 2 hours 30 minutes',
        '105 km',
        ...['4 seats', '12,500,000\u00a0VND', '~$481'],
        ...['7 seats', '13,500,000\u00a0VND', '~$519'],
      ],
      [
        '≈ 20 minutes',
        '5 km',
        ...['4 seats', '300,000\u00a0VND', '~$12'],
        ...['7 seats', '400,000\u00a0VND', '~$15'],
      ],
      [
        '≈ 1 hour',
        '40 km',
        ...['4 seats', '1,300,000\u00a0VND', '~$50'],
        ...['7 seats', '12,500,000\u00a0VND', '~$481'],
      ],
    ]);
    // Every card starts at the same place, so none says so.
    await expect(section.getByText('Airport pickup')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('AC20 the cards are in the HTML of the server, each an H3 under the H2, and the text of its link is its name', async ({
    request,
  }) => {
    const { html } = await htmlOf(request, `${WEB_URL}${pathOf(ROUTE_SLUGS.full)}`);

    const headings = headingsOf(html);
    const h2 = headings.findIndex(({ text }) => text === 'More routes from Da Nang Airport');
    expect(headings[h2]?.level).toBe(2);
    expect(headings.slice(h2 + 1, h2 + 4)).toEqual(
      ['Hue', 'Da Nang', 'Lang Co'].map((to) => ({ level: 3, text: `Da Nang Airport → ${to}` })),
    );
    expect(html).toMatch(
      /<a [^>]*href="[^"]*da-nang-airport-to-hue"[^>]*>Da Nang Airport → Hue<\/a>/,
    );
  });

  test('AC20 a card is white, with its photo of 16:10 on top, then the name, the time and the prices, "VND" and USD each on a line of its own', async ({
    page,
  }) => {
    for (const viewport of [PHONE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await open(page, pathOf(ROUTE_SLUGS.full));
      const card = cardsOf(page).first();

      expect(await styleOf(card, 'background-color')).toBe(await tokenColour(page, '--surface'));
      const fare = card.locator('dl > div').first();
      const parts = [
        card.locator('> :first-child'),
        card.getByRole('heading', { level: 3 }),
        card.locator('p'),
        fare.locator('dt'),
        fare.locator('dd').first(),
        fare.locator('dd').last(),
      ];
      const boxes = await Promise.all(parts.map(boxOf));
      for (const [index, box] of boxes.slice(1).entries()) {
        const above = boxes[index]!;
        expect(box.y, `part ${index + 1}`).toBeGreaterThanOrEqual(above.y + above.height - 0.5);
      }
      expect(boxes[0]!.width / boxes[0]!.height).toBeCloseTo(16 / 10, 1);
      // The photo reaches the border of the card on both sides.
      expect(boxes[0]!.width).toBeCloseTo((await boxOf(card)).width - 2, 0);

      expect(await typeOf(card.getByRole('heading', { level: 3 }))).toBe('18px 700 24px');
      expect(await typeOf(fare.locator('.ld-vnd__amount'))).toBe('17px 800 22px');
      expect(await typeOf(fare.locator('.ld-vnd__unit'))).toBe('13px 600 18px');
      expect(await typeOf(fare.locator('dd').last())).toBe('13px 400 18px');
      const prices = (await pricesOf(page)).filter(({ section }) =>
        section.startsWith('More routes'),
      );
      expect(prices).toHaveLength(6);
      expect(prices.every(({ unitUnder }) => unitUnder)).toBe(true);
    }
  });

  for (const width of [900, 1024, 1440]) {
    test(`AC20 at ${width} px, the cards are three equal columns on one line`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, pathOf(ROUTE_SLUGS.full));

      const boxes = await Promise.all((await cardsOf(page).all()).map(boxOf));
      const content = Math.min(1200, width) - 64;
      expect(boxes).toHaveLength(3);
      for (const [index, box] of boxes.entries()) {
        expect(box.width).toBeCloseTo((content - 48) / 3, 0);
        expect(box.y).toBeCloseTo(boxes[0]!.y, 0);
        expect(box.height).toBeCloseTo(boxes[0]!.height, 0);
        expect(box.x).toBeCloseTo((width - content) / 2 + index * (box.width + 24), 0);
      }
      expect(await sidewaysScroll(page)).toBe(0);
    });
  }

  for (const width of [320, 390, 600, 899]) {
    test(`AC20 at ${width} px, the cards are a row that scrolls sideways: each 78% of the frame, stopped at the margin of the page`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, pathOf(ROUTE_SLUGS.full));
      const cards = await cardsOf(page).all();
      const row = moreRoutes(page).getByRole('list').first();
      const leftOf = async (index: number) => (await boxOf(cards[index]!)).x;

      const first = await boxOf(cards[0]!);
      expect(first.x).toBeCloseTo(16, 0);
      expect(first.width).toBeCloseTo((width - 32) * 0.78, 0);
      expect((await leftOf(1)) - (first.x + first.width)).toBeCloseTo(12, 0);
      expect((await boxOf(cards[1]!)).y).toBeCloseTo(first.y, 0);

      // The scroll box leaves the 16px the shadow of a card reaches under it.
      const box = await boxOf(row);
      expect(box.y + box.height - (first.y + first.height)).toBeGreaterThanOrEqual(16);

      // Left a little before the second card, the row stops with that card at the margin.
      await row.evaluate((element, left) => element.scrollTo({ left }), first.width - 20);
      await expect.poll(() => leftOf(1)).toBeCloseTo(16, 0);
      // The row scrolls in its frame, never the page.
      expect(await sidewaysScroll(page)).toBe(0);
    });
  }

  test('AC20 at 390 px each card is one tab stop, and the one with the focus comes into the frame with its ring', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, pathOf(ROUTE_SLUGS.full));
    const links = cardsOf(page).getByRole('link');

    await links.first().focus();
    for (const index of [1, 2]) {
      await page.keyboard.press('Tab');
      await expect(links.nth(index)).toBeFocused();
      const card = cardsOf(page).nth(index);
      await expect
        .poll(async () => {
          const { x, width } = await boxOf(card);
          return x >= 0 && x + width <= PHONE.width;
        })
        .toBe(true);
      await expect.poll(() => styleOf(card, 'box-shadow')).toContain('0px 0px 0px');
    }
    // Back to the card in the middle too, then on to the call to action: the row stays where it is.
    await page.keyboard.press('Shift+Tab');
    await expect.poll(async () => (await boxOf(cardsOf(page).nth(1))).x).toBeCloseTo(16, 0);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(callToAction(page).getByRole('link').first()).toBeFocused();
  });

  test('AC20 a click beside the name of a card, on its photo, opens its route', async ({
    page,
  }) => {
    await open(page, pathOf(ROUTE_SLUGS.full));

    await cardsOf(page)
      .first()
      .click({ position: { x: 20, y: 20 } });

    await expect(page).toHaveURL(`${WEB_URL}${pathOf(ROUTE_SLUGS.eightDigits)}`);
  });

  test('AC20 with no exchange rate, a card has no USD line', async ({ page }) => {
    await open(page, pathOf(ROUTE_SLUGS.noRate));

    await expect(cardsOf(page)).toHaveCount(1);
    await expect(cardsOf(page).locator('dd')).toHaveText([
      '1,200,000\u00a0VND',
      '1,500,000\u00a0VND',
    ]);
    await expect(moreRoutes(page)).not.toContainText('$');
  });

  test('AC20 with no other route from the origin, there is no section', async ({ page }) => {
    for (const slug of [ROUTE_SLUGS.sparse, ROUTE_SLUGS.wayBack]) {
      await open(page, pathOf(slug));

      await expect(moreRoutes(page)).toHaveCount(0);
      await expect(page.getByRole('heading', { name: /^More routes/ })).toHaveCount(0);
    }
  });

  for (const width of [900, 1440]) {
    test(`AC21 at ${width} px, the chat buttons of the call to action wrap in a group of 420 px at most, against the right`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, pathOf(ROUTE_SLUGS.full));

      const band = callToAction(page);
      await expect(channelButtonsOf(band)).toHaveText(CHANNELS);
      const group = await boxOf(band.getByRole('list'));
      const bandBox = await boxOf(band);
      expect(group.width).toBeLessThanOrEqual(420);
      // The padding of the band is 32px.
      expect(group.x + group.width).toBeCloseTo(bandBox.x + bandBox.width - 32, 0);
      const buttons = await Promise.all((await channelButtonsOf(band).all()).map(boxOf));
      const lines = new Map<number, number>();
      for (const { x, y, width: wide } of buttons) {
        lines.set(Math.round(y), Math.max(lines.get(Math.round(y)) ?? 0, x + wide));
      }
      expect(lines.size).toBeGreaterThan(1);
      // Each line of buttons ends at the right edge of the group.
      for (const right of lines.values()) expect(right).toBeCloseTo(group.x + group.width, 0);
      expect(await styleOf(band, 'background-color')).toBe(await tokenColour(page, '--blue'));
    });
  }

  test('AC21 at 390 px, the buttons take the width of the band from the left, and the contact bar covers nothing of the end of the page', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, pathOf(ROUTE_SLUGS.full));

    const band = callToAction(page);
    const [bandBox, group, first] = await Promise.all(
      [band, band.getByRole('list'), band.getByRole('link').first()].map(boxOf),
    );
    // The padding of the band is 24px.
    expect(group!.width).toBeCloseTo(bandBox!.width - 48, 0);
    expect(first!.x).toBeCloseTo(group!.x, 0);

    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    );
    const bar = await boxOf(page.getByRole('navigation', { name: 'Contact', exact: true }));
    const lowest = await page
      .getByRole('contentinfo')
      .locator('a, button, p, li, span')
      .evaluateAll((elements) =>
        Math.max(...elements.map((element) => element.getBoundingClientRect().bottom)),
      );
    expect(lowest).toBeLessThanOrEqual(bar.y);
  });

  test('AC21 a chat button opens its channel at once and sends generate_lead with route_cta', async ({
    page,
  }) => {
    await stubChats(page.context());
    await openHydrated(page, `${WEB_URL}${pathOf(ROUTE_SLUGS.full)}`);
    await recordClicks(page);

    await clickChat(page, callToAction(page).getByRole('link', { name: 'WhatsApp' }));
    await clickChat(page, callToAction(page).getByRole('link', { name: 'Zalo' }));

    await expect
      .poll(() => leadsOf(page))
      .toEqual([
        { lead_source: 'whatsapp', lead_location: 'route_cta' },
        { lead_source: 'zalo', lead_location: 'route_cta' },
      ]);
    expect(await clicksPreventedOf(page)).toEqual([false, false]);
  });

  test('AC24 the list of routes keeps its call to action, and the list of day trips its card of the hourly car hire', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, '/en/routes');
    const band = page.locator('.ld-cta');
    expect(await styleOf(band.getByRole('list'), 'max-width')).toBe('none');
    expect(await styleOf(band.getByRole('list'), 'justify-content')).toBe('normal');

    // The look the way back had before this Epic (USR-TRIP01.11 of PCAR-104).
    await open(page, '/en/day-trips');
    const link = page.getByRole('main').locator('a[href="/en/hourly-car-hire"]');
    expect(await typeOf(link)).toBe('18px 700 29px');
    expect(await styleOf(link.locator('..'), 'padding')).toBe('16px 20px');
    const eyebrow = link.locator('span');
    expect(await styleOf(eyebrow, 'text-transform')).toBe('uppercase');
    expect(await styleOf(eyebrow, 'color')).toBe(await tokenColour(page, '--blue-text'));
  });
});
