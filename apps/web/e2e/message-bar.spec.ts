import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { linkOf, messageOf, openedTabs } from './support/chats';
import { collectErrors, type Engine, ENGINES, newEngineContext } from './support/engines';
import { test } from './support/fixtures';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_SITE_PORTS,
  STUB_REVALIDATE_SECRET,
} from './support/stub-site';

// Epic PCAR-52, Story PCAR-76. The message bar of the home page (USR-HOME01.22–.29): the fields From, To, Pickup time
// and Passengers, the swap button and the button "Message on WhatsApp" in the hero (AC1); the places of the visible
// routes as suggestions of From and To (AC4); the pickup time checked against now in Vietnam, whatever the time zone of
// the device (AC7); passengers from 1 to 20 (AC8); the swap of From and To (AC9); no bar when WhatsApp has no valid
// number (AC10); and the bar used by touch, mouse and keyboard in Chromium, Firefox and WebKit (AC12).
//
// Story PCAR-77: the button opens https://wa.me/<number> with the message written in advance in its text, in the
// language of the page, with the English summary line on every page but /en (AC2, AC3), the empty flight number when
// From is an airport (AC5), the line of an empty field left empty (AC6), and the generate_lead of the bar (AC11).
//
// The tests on the seed are tagged @local: they need an api with the data of the dev profile (PCAR-61): WhatsApp
// 15555550100 and the routes of R__seed_dev_routes.sql. AC10 runs on a web of its own, on a stub api the test drives.

const WHATSAPP_URL = 'https://wa.me/15555550100';
const FORM_NAME = 'Book a private car on WhatsApp';
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

/** The places of the visible routes of the seed in English: the origins and destinations, each once. */
const SEED_PLACES_EN = ['Da Nang', 'Hoi An', 'Da Nang Airport', 'Hue'];

/** Vietnam is UTC+7 all year. */
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Now in Vietnam, moved by some minutes, as a value of datetime-local. */
const vietnamTime = (minutes = 0) =>
  new Date(Date.now() + VIETNAM_OFFSET_MS + minutes * 60_000).toISOString().slice(0, 16);

const messageBar = (page: Page) => page.getByRole('form', { name: FORM_NAME });

/** The months as the English line of the message writes them. */
const ENGLISH_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** A datetime-local value as /en writes it in the message: `d MMM yyyy HH:mm`. */
const englishPickup = (value: string) => {
  const [date = '', time = ''] = value.split('T');
  const [year, month, day] = date.split('-').map(Number);
  return `${day} ${ENGLISH_MONTHS[(month ?? 1) - 1]} ${year} ${time}`;
};

/** The bar in any language. */
const anyBar = (page: Page) => page.locator('form.ld-search');

/** The error of the pickup time: an alert of the bar, not the route announcer of Next, which is an alert too. */
const pickupError = (page: Page) => anyBar(page).getByRole('alert');

/** WhatsApp opens in a new tab: here it answers a page of this test, so nothing leaves the machine. */
async function stubWhatsApp(context: BrowserContext) {
  await context.route('https://wa.me/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<title>WhatsApp</title>' }),
  );
}

/** Opens a page and waits for hydration, when the button of the bar sends the form. */
async function openHome(page: Page, path = '/en', timeout = 60_000) {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(anyBar(page).locator('button[type="submit"]')).toHaveCount(1, { timeout });
}

/**
 * Records, from the start of the load, every element of the message bar that the browser reports as moved by a layout
 * shift (AC1: the layout does not move when the page has loaded). A text that only grows when the web font replaces
 * its fallback keeps its place and is not a move; the shift of the whole page is the CLS of perf:lighthouse, 0 on
 * mobile (AC39 of PCAR-8), which runs on a production build with no dev indicator.
 */
async function watchBarShifts(page: Page) {
  await page.addInitScript(() => {
    type Shift = {
      hadRecentInput: boolean;
      sources: { node: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[];
    };
    const record = window as unknown as { __barShifts: string[] };
    record.__barShifts = [];
    const describe = (rect: DOMRectReadOnly) => `${rect.x},${rect.y} ${rect.width}x${rect.height}`;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as Shift[]) {
        if (entry.hadRecentInput) continue;
        for (const { node, previousRect, currentRect } of entry.sources) {
          const element = node instanceof Element ? node : node?.parentElement;
          const moved = previousRect.x !== currentRect.x || previousRect.y !== currentRect.y;
          if (!moved || !element?.closest('form.ld-search')) continue;
          record.__barShifts.push(
            `${element.tagName}.${String(element.className)} ${describe(previousRect)} -> ${describe(currentRect)}`,
          );
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

/** The elements of the bar that moved since the load. */
const barShifts = (page: Page) =>
  page.evaluate(() => (window as unknown as { __barShifts: string[] }).__barShifts);

/** What the engine computes for the surface of the bar. */
const surfaceOf = (locator: Locator) =>
  locator.evaluate((element) => {
    const style = getComputedStyle(element);
    const { x, y, width, height } = element.getBoundingClientRect();
    return {
      backdropFilter: style.backdropFilter || style.getPropertyValue('-webkit-backdrop-filter'),
      backgroundColor: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      rect: { x, y, width, height },
    };
  });

test.describe('the message bar on the seed @local', () => {
  test.describe.configure({ timeout: 120_000 });

  test.beforeEach(async ({ context }) => {
    await stubWhatsApp(context);
  });

  test.describe('AC1 at 390 px', () => {
    test.use({ viewport: PHONE });

    test('AC1 shows every field and the button in the hero, under the lead', async ({ page }) => {
      await openHome(page);
      const bar = messageBar(page);
      const hero = page.locator('main section').first();

      await expect(hero.getByRole('form', { name: FORM_NAME })).toBeVisible();
      await expect(bar.getByRole('combobox', { name: 'From' })).toBeVisible();
      await expect(bar.getByRole('combobox', { name: 'To' })).toBeVisible();
      await expect(bar.getByLabel('Pickup time (VN time)')).toBeVisible();
      await expect(bar.getByRole('spinbutton', { name: 'Passengers' })).toBeVisible();
      await expect(bar.getByRole('button', { name: 'Message on WhatsApp' })).toBeVisible();

      // In the flow, space-6 under the lead, the width of the hero inside its 16px gutters, and nothing wider.
      const lead = await page.getByText(/^Airport transfers/).boundingBox();
      const box = await bar.boundingBox();
      expect(box?.y ?? 0).toBeGreaterThanOrEqual((lead?.y ?? 0) + (lead?.height ?? 0) + 24);
      expect(box?.x).toBe(16);
      expect(box?.width).toBe(358);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      // One column below 420px: the four fields one under the other.
      const fields = await bar
        .locator('.ld-search__field')
        .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().x));
      expect(new Set(fields).size).toBe(1);
    });

    test('AC1 keeps the lead off the photo: the band at the bottom of the hero starts under it', async ({
      page,
    }) => {
      await openHome(page);
      const hero = page.locator('main section').first();
      const heroBox = await hero.boundingBox();
      const leadBox = await page.getByText(/^Airport transfers/).boundingBox();
      // The band of the photo is transparent from --band-top above the bottom of the hero, as the mask of the photo says.
      const bandTopPx = await hero.evaluate((element) => {
        const probe = document.createElement('div');
        probe.style.position = 'absolute';
        probe.style.height = 'var(--band-top)';
        element.append(probe);
        const height = probe.getBoundingClientRect().height;
        probe.remove();
        return height;
      });
      expect(bandTopPx).toBeGreaterThan(0);
      const leadBottom = (leadBox?.y ?? 0) + (leadBox?.height ?? 0);
      expect(leadBottom).toBeLessThanOrEqual(
        (heroBox?.y ?? 0) + (heroBox?.height ?? 0) - bandTopPx,
      );
    });
  });

  test.describe('AC1 at 1440 px', () => {
    test.use({ viewport: DESKTOP });

    test('AC1 lies the bar on the band at the bottom of the hero, in one row', async ({ page }) => {
      await openHome(page);
      const bar = messageBar(page);
      const heroBox = await page.locator('main section').first().boundingBox();
      const box = await bar.boundingBox();

      // space-10 above the bottom of the hero; 16px outside the column of the text, which starts at 152px.
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBe(
        (heroBox?.y ?? 0) + (heroBox?.height ?? 0) - 40,
      );
      expect(box?.x).toBe(136);
      expect(box?.width).toBe(1168);
      // One row: the four fields and the button share a line.
      const tops = await bar
        .locator(':scope > .ld-search__field, :scope > .ld-search__cell, :scope > .ld-btn')
        .evaluateAll((elements) =>
          elements.map((element) => {
            const rect = element.getBoundingClientRect();
            return Math.round(rect.y + rect.height / 2);
          }),
        );
      expect(tops).toHaveLength(5);
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
      // The text of the hero stays above the band of the photo, 300px above the bottom.
      const lead = await page.getByText(/^Airport transfers/).boundingBox();
      expect((lead?.y ?? 0) + (lead?.height ?? 0)).toBeLessThanOrEqual(
        (heroBox?.y ?? 0) + (heroBox?.height ?? 0) - 300,
      );
    });

    test('AC1 writes the bar in the language of the page', async ({ page }) => {
      await openHome(page, '/vi');
      const bar = page.getByRole('form', { name: 'Đặt xe riêng qua WhatsApp' });

      await expect(bar.getByRole('combobox', { name: 'Từ' })).toHaveAttribute(
        'placeholder',
        'Thành phố, sân bay hoặc khách sạn',
      );
      await expect(bar.getByRole('combobox', { name: 'Đến' })).toBeVisible();
      await expect(bar.getByLabel('Thời gian đón (giờ VN)')).toBeVisible();
      await expect(bar.getByRole('spinbutton', { name: 'Số khách' })).toBeVisible();
      await expect(bar.getByRole('button', { name: 'Đổi chỗ Từ và Đến' })).toBeVisible();
      await expect(
        bar.getByRole('button', { name: 'Nhắn WhatsApp (mở trong tab mới)' }),
      ).toBeVisible();
    });

    test('AC1 turns the glass of the bar into the solid surface when the device asks for less motion, moving nothing', async ({
      page,
    }) => {
      await page.addInitScript(() => window.localStorage.setItem('theme', 'light'));
      await openHome(page);
      const bar = messageBar(page);
      const glass = await surfaceOf(bar);
      expect(glass.backdropFilter).toMatch(/blur\(12px\)/);

      await page.emulateMedia({ reducedMotion: 'reduce' });

      const solid = await surfaceOf(bar);
      expect(solid.backdropFilter).toBe('none');
      expect(solid.backgroundColor).toBe('rgb(255, 255, 255)');
      expect(solid.backgroundImage).toBe('none');
      expect(solid.rect).toEqual(glass.rect);
    });

    test('AC1 turns the glass of the bar solid on a weak device, from the first frame', async ({
      page,
    }) => {
      await page.addInitScript(() => window.localStorage.setItem('theme', 'dark'));
      await page.addInitScript(() =>
        Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 2 }),
      );
      await openHome(page);

      await expect(page.locator('html')).toHaveClass(/\bld-solid\b/);
      const solid = await surfaceOf(messageBar(page));
      expect(solid.backdropFilter).toBe('none');
      expect(solid.backgroundColor).toBe('rgb(18, 28, 46)');
    });
  });

  test('AC1 sends the bar in the HTML of the server, its button a link to WhatsApp', async ({
    request,
  }) => {
    const response = await request.get('/en');
    expect(response.status()).toBe(200);
    const html = await response.text();

    expect(html).toContain(`aria-label="${FORM_NAME}"`);
    for (const label of [
      'From',
      'To',
      'Pickup time (VN time)',
      'Passengers',
      'Message on WhatsApp',
    ]) {
      expect(html).toContain(`>${label}<`);
    }
    expect(html).toMatch(
      new RegExp(`<a [^>]*href="${WHATSAPP_URL}" target="_blank" rel="noopener noreferrer"`),
    );
    for (const place of SEED_PLACES_EN) expect(html).toContain(`<option value="${place}">`);
    // The message bar is a form, not a search (USR-HOME01.22).
    expect(html).not.toContain('role="search"');
  });

  test('AC4 suggests the places of the visible routes in From and To, and "Hoi" finds "Hoi An"', async ({
    page,
  }) => {
    await openHome(page);
    const from = messageBar(page).getByRole('combobox', { name: 'From' });
    const to = messageBar(page).getByRole('combobox', { name: 'To' });
    const listId = await from.getAttribute('list');
    expect(await to.getAttribute('list')).toBe(listId);
    const options = await page
      .locator(`datalist[id="${listId}"] option`)
      .evaluateAll((elements) => elements.map((option) => (option as HTMLOptionElement).value));
    expect(options).toEqual(SEED_PLACES_EN);

    await from.fill('Hoi');
    // The browser shows the options that hold what the guest typed.
    const typed = (await from.inputValue()).toLowerCase();
    expect(options.filter((option) => option.toLowerCase().includes(typed))).toEqual(['Hoi An']);
  });

  test('AC4 suggests the places in the language of the page', async ({ page }) => {
    await openHome(page, '/vi');
    const from = page.getByRole('combobox', { name: 'Từ' });
    const options = await page
      .locator(`datalist[id="${await from.getAttribute('list')}"] option`)
      .evaluateAll((elements) => elements.map((option) => (option as HTMLOptionElement).value));

    expect(options).toEqual(expect.arrayContaining(['Đà Nẵng', 'Hội An', 'Sân bay Đà Nẵng']));
    expect(options).not.toContain('Hoi An');
  });

  test('AC4 takes a place that is not in the suggestions, word for word', async ({ page }) => {
    await openHome(page);
    const from = messageBar(page).getByRole('combobox', { name: 'From' });

    await from.fill('Four Seasons The Nam Hai');

    await expect(from).toHaveValue('Four Seasons The Nam Hai');
  });

  // The arrow keys and Enter in the list of suggestions are the browser's own list of the datalist, which no headless
  // browser draws, so no test here presses them; Enter in From, which must not send the form, is tested under AC12.

  for (const timezoneId of ['Asia/Ho_Chi_Minh', 'Asia/Seoul', 'Europe/Paris']) {
    test.describe(`AC7 on a device in ${timezoneId}`, () => {
      test.use({ timezoneId, viewport: DESKTOP });

      test(`AC7 ${timezoneId} lets the picker start at now in Vietnam`, async ({ page }) => {
        await openHome(page);
        const pickup = messageBar(page).getByLabel('Pickup time (VN time)');

        await pickup.focus();

        const min = await pickup.getAttribute('min');
        expect([vietnamTime(-1), vietnamTime(0), vietnamTime(1)]).toContain(min);
      });

      test(`AC7 ${timezoneId} refuses a time typed before now in Vietnam, in the language of the page`, async ({
        page,
        context,
      }) => {
        const tabs = openedTabs(context);
        await openHome(page, '/vi');
        const pickup = page.getByLabel('Thời gian đón (giờ VN)');

        await pickup.fill(vietnamTime(-5));
        await page.getByRole('button', { name: /Nhắn WhatsApp/ }).click();

        await expect(pickupError(page)).toHaveText(
          'Thời gian đón đã qua. Hãy chọn thời gian muộn hơn (giờ Việt Nam).',
        );
        await expect(pickup).toBeFocused();
        await expect(pickup).toHaveAttribute('aria-invalid', 'true');
        await page.waitForTimeout(500);
        expect(tabs).toEqual([]);
      });

      test(`AC7 ${timezoneId} takes a time later than now in Vietnam, even when it has passed where the device is`, async ({
        page,
        context,
      }) => {
        const tabs = openedTabs(context);
        await openHome(page);

        // 90 minutes from now in Vietnam has passed in Seoul (UTC+9) and is hours ahead in Paris.
        await messageBar(page).getByLabel('Pickup time (VN time)').fill(vietnamTime(90));
        await messageBar(page)
          .getByRole('button', { name: /Message on WhatsApp/ })
          .click();

        await expect.poll(() => tabs.map(linkOf)).toEqual([WHATSAPP_URL]);
        await expect(pickupError(page)).toHaveCount(0);
      });
    });
  }

  test('AC7 hides the error once the guest picks a later time', async ({ page }) => {
    await openHome(page);
    const pickup = messageBar(page).getByLabel('Pickup time (VN time)');
    await pickup.fill(vietnamTime(-60));
    await messageBar(page)
      .getByRole('button', { name: /Message on WhatsApp/ })
      .click();
    await expect(pickupError(page)).toBeVisible();

    await pickup.fill(vietnamTime(24 * 60));

    await expect(pickupError(page)).toHaveCount(0);
    await expect(pickup).not.toHaveAttribute('aria-invalid');
  });

  test('AC8 starts at 2 passengers, and goes from 1 to 20 with "−" and "+", each off at its end', async ({
    page,
  }) => {
    await openHome(page);
    const bar = messageBar(page);
    const count = bar.getByRole('spinbutton', { name: 'Passengers' });
    const fewer = bar.getByRole('button', { name: 'Fewer passengers' });
    const more = bar.getByRole('button', { name: 'More passengers' });

    await expect(count).toHaveValue('2');
    await fewer.click();
    await expect(count).toHaveValue('1');
    await expect(fewer).toHaveAttribute('aria-disabled', 'true');
    // Playwright waits for a button with aria-disabled to be on: the press at the end of the range is forced.
    await fewer.click({ force: true });
    await expect(count).toHaveValue('1');
    await expect(fewer).toBeFocused();

    for (let press = 0; press < 19; press += 1) await more.click();
    await expect(count).toHaveValue('20');
    await expect(more).toHaveAttribute('aria-disabled', 'true');
    await more.click({ force: true });
    await expect(count).toHaveValue('20');
    await expect(fewer).toHaveAttribute('aria-disabled', 'false');
  });

  test('AC8 brings a number typed out of the range back to 20 when the guest leaves the field', async ({
    page,
  }) => {
    await openHome(page);
    const count = messageBar(page).getByRole('spinbutton', { name: 'Passengers' });

    await count.fill('45');
    await count.blur();

    await expect(count).toHaveValue('20');
  });

  test('AC9 swaps "Huế" and "Hội An" with the swap button', async ({ page }) => {
    await openHome(page, '/vi');
    const from = page.getByRole('combobox', { name: 'Từ' });
    const to = page.getByRole('combobox', { name: 'Đến' });
    await from.fill('Huế');
    await to.fill('Hội An');

    await page.getByRole('button', { name: 'Đổi chỗ Từ và Đến' }).click();

    await expect(from).toHaveValue('Hội An');
    await expect(to).toHaveValue('Huế');
  });

  test('AC12 Enter in From moves on to To, and Enter in Passengers opens WhatsApp', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openHome(page);
    const bar = messageBar(page);

    await bar.getByRole('combobox', { name: 'From' }).fill('Hue');
    await bar.getByRole('combobox', { name: 'From' }).press('Enter');
    await expect(bar.getByRole('combobox', { name: 'To' })).toBeFocused();
    await page.waitForTimeout(500);
    expect(tabs).toEqual([]);

    await bar.getByRole('spinbutton', { name: 'Passengers' }).press('Enter');
    await expect.poll(() => tabs.map(linkOf)).toEqual([WHATSAPP_URL]);
  });
});

/** A time in Vietnam before the trip of the SPEC, 15/12/2026 08:00, so its example is no time that has passed (AC7). */
const BEFORE_THE_EXAMPLE = new Date('2026-12-14T10:00:00+07:00');

/** The summary line of the trip of AC2, on every page but /en. */
const SUMMARY_AC2 = 'Private car request: Hue → Hoi An, 15 Dec 2026 08:00, 2 passengers.';

/** The labels of the bar, and the names of the places of the seed, in each language. */
const BAR_IN = {
  en: { from: 'From', to: 'To', pickup: 'Pickup time (VN time)', hue: 'Hue', hoiAn: 'Hoi An' },
  vi: { from: 'Từ', to: 'Đến', pickup: 'Thời gian đón (giờ VN)', hue: 'Huế', hoiAn: 'Hội An' },
  ko: { from: '출발', to: '도착', pickup: '픽업 시간 (베트남 시간)', hue: '후에', hoiAn: '호이안' },
  zh: { from: '出发地', to: '目的地', pickup: '接送时间（越南时间）', hue: '顺化', hoiAn: '会安' },
  ja: {
    from: '出発地',
    to: '目的地',
    pickup: 'お迎え日時（ベトナム時間）',
    hue: 'フエ',
    hoiAn: 'ホイアン',
  },
  fr: {
    from: 'Départ',
    to: 'Arrivée',
    pickup: 'Prise en charge (heure VN)',
    hue: 'Hué',
    hoiAn: 'Hoi An',
  },
} as const;

type BarLocale = keyof typeof BAR_IN;

/** The lines of the message of the trip of AC2 on /en, the version of the table that every language translates. */
const ENGLISH_LINES_AC2 = [
  "Hello Lantern Drivers, I'd like to book a private car:",
  '• From: Hue',
  '• To: Hoi An',
  '• Pickup time: 15 Dec 2026 08:00',
  '• Passengers: 2',
];

/** Fills the bar of a page with a trip, presses its button, and gives the message of the tab that opens. */
async function sendTrip(
  page: Page,
  tabs: string[],
  locale: BarLocale,
  trip: { from?: string; to?: string; pickup?: string },
): Promise<string | null | undefined> {
  const labels = BAR_IN[locale];
  const bar = anyBar(page);
  if (trip.from !== undefined)
    await bar.getByRole('combobox', { name: labels.from }).fill(trip.from);
  if (trip.to !== undefined) await bar.getByRole('combobox', { name: labels.to }).fill(trip.to);
  if (trip.pickup !== undefined) await bar.getByLabel(labels.pickup).fill(trip.pickup);
  await bar.locator('button[type="submit"]').click();
  await expect.poll(() => tabs.map(linkOf)).toEqual([WHATSAPP_URL]);
  return messageOf(tabs[0]);
}

/** The parameters of each generate_lead in the data layer of the page, in order. */
async function leadsOf(page: Page): Promise<unknown[]> {
  const commands = await page.evaluate(() => {
    const dataLayer = (window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer;
    return dataLayer?.map((entry) => Array.from(entry)) ?? [];
  });
  return commands
    .filter(([command, name]) => command === 'event' && name === 'generate_lead')
    .map(([, , params]) => params);
}

test.describe('the message written in advance on the seed @local', () => {
  test.describe.configure({ timeout: 120_000 });
  test.use({ viewport: DESKTOP });

  test.beforeEach(async ({ page, context }) => {
    await stubWhatsApp(context);
    await page.clock.setFixedTime(BEFORE_THE_EXAMPLE);
  });

  test('AC2 opens WhatsApp on /vi with the example of the SPEC, word for word', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openHome(page, '/vi');

    const message = await sendTrip(page, tabs, 'vi', {
      from: 'Huế',
      to: 'Hội An',
      pickup: '2026-12-15T08:00',
    });

    expect(tabs[0]?.startsWith(`${WHATSAPP_URL}?text=`)).toBe(true);
    expect(message).toBe(
      [
        'Xin chào Lantern Drivers, tôi muốn đặt xe riêng:',
        '• Từ: Huế',
        '• Đến: Hội An',
        '• Thời gian đón: 15/12/2026 08:00',
        '• Số khách: 2',
        SUMMARY_AC2,
      ].join('\n'),
    );
  });

  test('AC3 writes the en version of the table on /en, with no summary line', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openHome(page, '/en');

    const message = await sendTrip(page, tabs, 'en', {
      from: 'Hue',
      to: 'Hoi An',
      pickup: '2026-12-15T08:00',
    });

    expect(message).toBe(ENGLISH_LINES_AC2.join('\n'));
  });

  for (const locale of ['ko', 'zh', 'ja', 'fr'] as const) {
    test(`AC3 writes the lines in the language of /${locale}, then the English summary`, async ({
      page,
      context,
    }) => {
      const tabs = openedTabs(context);
      await openHome(page, `/${locale}`);
      const labels = BAR_IN[locale];

      const message = await sendTrip(page, tabs, locale, {
        from: labels.hue,
        to: labels.hoiAn,
        pickup: '2026-12-15T08:00',
      });

      const lines = message?.split('\n') ?? [];
      expect(lines).toHaveLength(ENGLISH_LINES_AC2.length + 1);
      expect(lines.at(-1)).toBe(SUMMARY_AC2);
      const translated = lines.slice(0, -1);
      // No raw key, no argument left unfilled, and no line of the English version.
      for (const [index, line] of translated.entries()) {
        expect(line).not.toMatch(/MessageBar|[{}]/);
        expect(line).not.toBe(ENGLISH_LINES_AC2[index]);
      }
      expect(translated[0]).toContain('Lantern Drivers');
      expect(translated[1]).toContain(labels.hue);
      expect(translated[2]).toContain(labels.hoiAn);
      expect(translated[3]).toMatch(/2026/);
      expect(translated[4]).toMatch(/2$/);
    });
  }

  test('AC5 adds the empty flight number after the pickup time for "Sân bay Đà Nẵng" on /vi', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openHome(page, '/vi');

    const message = await sendTrip(page, tabs, 'vi', {
      from: 'Sân bay Đà Nẵng',
      to: 'Hội An',
      pickup: '2026-12-15T08:00',
    });

    expect(message?.split('\n')).toEqual([
      'Xin chào Lantern Drivers, tôi muốn đặt xe riêng:',
      '• Từ: Sân bay Đà Nẵng',
      '• Đến: Hội An',
      '• Thời gian đón: 15/12/2026 08:00',
      '• Số hiệu chuyến bay: ',
      '• Số khách: 2',
      'Private car request: Da Nang Airport → Hoi An, 15 Dec 2026 08:00, 2 passengers.',
    ]);
  });

  test('AC5 adds the flight number for "da nang airport" on /en', async ({ page, context }) => {
    const tabs = openedTabs(context);
    await openHome(page, '/en');

    const message = await sendTrip(page, tabs, 'en', { from: 'da nang airport', to: 'Hoi An' });

    expect(message?.split('\n').slice(3, 5)).toEqual(['• Pickup time: ', '• Flight number: ']);
  });

  test('AC5 adds no flight number when From is no airport', async ({ page, context }) => {
    const tabs = openedTabs(context);
    await openHome(page, '/en');

    const message = await sendTrip(page, tabs, 'en', { from: 'Da Nang', to: 'Da Nang Airport' });

    expect(message).not.toContain('Flight number');
  });

  test('AC6 opens WhatsApp with From and the pickup time empty, their lines left empty and out of the summary', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openHome(page, '/vi');

    const message = await sendTrip(page, tabs, 'vi', { to: 'Hội An' });

    expect(message?.split('\n')).toEqual([
      'Xin chào Lantern Drivers, tôi muốn đặt xe riêng:',
      '• Từ: ',
      '• Đến: Hội An',
      '• Thời gian đón: ',
      '• Số khách: 2',
      'Private car request: to Hoi An, 2 passengers.',
    ]);
  });

  test('AC11 sends generate_lead with whatsapp and message_bar, and nothing the guest typed', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openHome(page, '/en');

    await sendTrip(page, tabs, 'en', { from: 'Four Seasons The Nam Hai', to: 'Hoi An' });

    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'whatsapp', lead_location: 'message_bar' }]);
    const dataLayer = await page.evaluate(() =>
      JSON.stringify((window as unknown as { dataLayer?: unknown }).dataLayer ?? []),
    );
    expect(dataLayer).not.toContain('Four Seasons');
    expect(dataLayer).not.toContain('Hoi An');
  });

  test('AC11 sends no generate_lead when WhatsApp does not open, on a pickup time that has passed', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openHome(page, '/en');
    const bar = messageBar(page);

    await bar.getByLabel('Pickup time (VN time)').fill('2026-12-14T09:00');
    await bar.getByRole('button', { name: /Message on WhatsApp/ }).click();

    await expect(pickupError(page)).toBeVisible();
    // The click starts the Google tag, which would have sent an event it held by now.
    await page.waitForTimeout(1_000);
    expect(tabs).toEqual([]);
    expect(await leadsOf(page)).toEqual([]);
  });
});

for (const engine of Object.keys(ENGINES) as Engine[]) {
  test.describe(`AC12 ${engine} @local`, () => {
    test.describe.configure({ timeout: 180_000 });

    for (const viewport of [PHONE, DESKTOP]) {
      test(`AC12 ${engine} at ${viewport.width}px: every field by keyboard, mouse or touch, then WhatsApp opens`, async ({}, testInfo) => {
        const browser = await ENGINES[engine].launch();
        try {
          const { baseURL, httpCredentials } = testInfo.project.use;
          const context = await newEngineContext(browser, {
            viewport,
            ...(baseURL ? { baseURL } : {}),
            ...(httpCredentials ? { httpCredentials } : {}),
          });
          await stubWhatsApp(context);
          const page = await context.newPage();
          const tabs = openedTabs(context);
          const errors = collectErrors(page);
          // Three engines run at once on the dev server: hydration may take longer than in the other tests.
          await openHome(page, '/en', 90_000);
          const bar = messageBar(page);

          // Every field has a name that assistive technology reads.
          const from = bar.getByRole('combobox', { name: 'From' });
          const to = bar.getByRole('combobox', { name: 'To' });
          const pickup = bar.getByLabel('Pickup time (VN time)');
          const count = bar.getByRole('spinbutton', { name: 'Passengers' });
          const more = bar.getByRole('button', { name: 'More passengers' });
          const submit = bar.getByRole('button', {
            name: 'Message on WhatsApp (opens in a new tab)',
          });
          await expect(bar.getByRole('group', { name: 'Passengers' })).toBeVisible();

          // Mouse or touch to the first field, then the keyboard: Tab goes From, swap, To.
          await from.click();
          await page.keyboard.type('Hue');
          await page.keyboard.press('Tab');
          await expect(bar.getByRole('button', { name: 'Swap From and To' })).toBeFocused();
          await page.keyboard.press('Tab');
          await expect(to).toBeFocused();
          await page.keyboard.type('Hoi An');
          await pickup.fill(vietnamTime(24 * 60));
          await more.click();
          await expect(count).toHaveValue('3');
          await more.focus();
          await page.keyboard.press('Enter');
          await expect(count).toHaveValue('4');
          await expect(from).toHaveValue('Hue');
          await expect(to).toHaveValue('Hoi An');

          // On a phone, every control takes a touch of 44px at least: the round buttons through their ::before.
          if (viewport.width < 900) {
            for (const field of await bar.locator('.ld-search__field').all()) {
              expect((await field.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
            }
            expect((await submit.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
            const touchAreas = await bar
              .locator('.ld-search__swap, .ld-stepper__btn')
              .evaluateAll((buttons) =>
                buttons.map((button) => {
                  const before = getComputedStyle(button, '::before');
                  return Math.min(
                    Number.parseFloat(before.width),
                    Number.parseFloat(before.height),
                  );
                }),
              );
            expect(touchAreas).toHaveLength(3);
            for (const size of touchAreas) expect(size).toBeGreaterThanOrEqual(44);
          }

          await submit.focus();
          await page.keyboard.press('Enter');

          // WhatsApp opens with the whole message of what the guest filled (Story PCAR-77).
          await expect.poll(() => tabs.map(linkOf), { timeout: 15_000 }).toEqual([WHATSAPP_URL]);
          expect(messageOf(tabs[0])).toBe(
            [
              "Hello Lantern Drivers, I'd like to book a private car:",
              '• From: Hue',
              '• To: Hoi An',
              `• Pickup time: ${englishPickup(await pickup.inputValue())}`,
              '• Passengers: 4',
            ].join('\n'),
          );
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      });
    }
  });
}

// Bug PCAR-99: from 900px, where the bar is one row, the pickup time showed only part of its date and time. The browser
// draws the date and time of the field in the language of the browser, not of the page (USR-HOME01.26), so each page
// opens in a browser of its language.
const BROWSER_LOCALES = {
  en: 'en-US',
  vi: 'vi-VN',
  ko: 'ko-KR',
  zh: 'zh-CN',
  ja: 'ja-JP',
  fr: 'fr-FR',
} as const;
const ONE_ROW_WIDTHS = [900, 1440] as const;
/** The grid of 2 × 2, from its first width to its last, with the widths where Bug PCAR-135 was measured. */
const TWO_BY_TWO_WIDTHS = [420, 430, 480, 540, 599, 600, 899] as const;

/**
 * A pickup time whose text takes a fraction of a pixel in Firefox: 225.3px. The digits of a date change the width of its
 * text, so the date is fixed, not tomorrow, for the test to say the same every day (Bug PCAR-133).
 */
const FRACTIONAL_WIDTH_PICKUP = '2026-12-22T17:13';

/** How much narrower than its text the field may measure: a rounding of the layout, too little to cut a character. */
const FIT_TOLERANCE_PX = 0.5;

/**
 * The width the pickup time takes, and the width its date and time need as the browser draws them now, both with their
 * fraction of a pixel, which clientWidth would round off. The needed width is that of a copy of the field sized by its
 * content: by `field-sizing: content` in Chromium and WebKit, and by the auto width in Firefox, which has no field-sizing
 * and sizes its date and time box by its content already.
 */
const pickupFit = (pickup: Locator) =>
  pickup.evaluate((input: HTMLInputElement) => {
    const copy = input.cloneNode() as HTMLInputElement;
    copy.value = input.value;
    copy.removeAttribute('id');
    copy.style.cssText =
      'field-sizing: content; width: auto; min-width: 0; position: absolute; visibility: hidden';
    input.parentElement?.append(copy);
    const needed = copy.getBoundingClientRect().width;
    copy.remove();
    return { value: input.value, width: input.getBoundingClientRect().width, needed };
  });

for (const engine of Object.keys(ENGINES) as Engine[]) {
  test.describe(`AC12 ${engine} pickup time @local`, () => {
    test.describe.configure({ timeout: 240_000 });

    for (const width of ONE_ROW_WIDTHS) {
      test(`AC12 ${engine} shows the whole pickup date and time at ${width}px, empty and filled, in every language`, async ({}, testInfo) => {
        const browser = await ENGINES[engine].launch();
        try {
          const { baseURL, httpCredentials } = testInfo.project.use;
          const cut: string[] = [];
          for (const [language, locale] of Object.entries(BROWSER_LOCALES)) {
            const context = await newEngineContext(browser, {
              viewport: { width, height: DESKTOP.height },
              locale,
              ...(baseURL ? { baseURL } : {}),
              ...(httpCredentials ? { httpCredentials } : {}),
            });
            try {
              const page = await context.newPage();
              await openHome(page, `/${language}`, 90_000);
              const pickup = anyBar(page).locator('input[type="datetime-local"]');

              const empty = await pickupFit(pickup);
              await pickup.fill(FRACTIONAL_WIDTH_PICKUP);
              const filled = await pickupFit(pickup);

              for (const fit of [empty, filled]) {
                if (fit.width < fit.needed - FIT_TOLERANCE_PX) {
                  cut.push(
                    `/${language} (${locale}) "${fit.value}": ${fit.width}px of ${fit.needed}px`,
                  );
                }
              }
            } finally {
              await context.close();
            }
          }
          expect(cut).toEqual([]);
        } finally {
          await browser.close();
        }
      });
    }
  });
}

// Bug PCAR-135: the same in the grid of 2 × 2, from 420px. The page opens once in each language and the window then takes
// each width, since only the layout changes between them.
for (const engine of Object.keys(ENGINES) as Engine[]) {
  test.describe(`AC12 ${engine} pickup time in the grid of 2 × 2 @local`, () => {
    test.describe.configure({ timeout: 240_000 });

    test(`AC12 ${engine} shows the whole pickup date and time from 420px to 899px, empty and filled, in every language`, async ({}, testInfo) => {
      const browser = await ENGINES[engine].launch();
      try {
        const { baseURL, httpCredentials } = testInfo.project.use;
        const cut: string[] = [];
        for (const [language, locale] of Object.entries(BROWSER_LOCALES)) {
          const context = await newEngineContext(browser, {
            viewport: { width: TWO_BY_TWO_WIDTHS[0], height: DESKTOP.height },
            locale,
            ...(baseURL ? { baseURL } : {}),
            ...(httpCredentials ? { httpCredentials } : {}),
          });
          try {
            const page = await context.newPage();
            await openHome(page, `/${language}`, 90_000);
            const pickup = anyBar(page).locator('input[type="datetime-local"]');

            for (const value of ['', FRACTIONAL_WIDTH_PICKUP]) {
              await pickup.fill(value);
              for (const width of TWO_BY_TWO_WIDTHS) {
                await page.setViewportSize({ width, height: DESKTOP.height });
                const fit = await pickupFit(pickup);
                if (fit.width < fit.needed - FIT_TOLERANCE_PX) {
                  cut.push(
                    `/${language} (${locale}) at ${width}px "${fit.value}": ${fit.width}px of ${fit.needed}px`,
                  );
                }
              }
            }
          } finally {
            await context.close();
          }
        }
        expect(cut).toEqual([]);
      } finally {
        await browser.close();
      }
    });
  });
}

// From 900px the column of the pickup time is as wide as its field, and its error sits under the field in that column:
// the long text of the error wraps there, and neither widens the column nor narrows From and To (USR-HOME01.26). In the
// grid of 2 × 2 the error keeps the split of the row too.
for (const width of [...TWO_BY_TWO_WIDTHS, ...ONE_ROW_WIDTHS]) {
  test.describe(`AC12 at ${width}px`, () => {
    test.use({ viewport: { width, height: DESKTOP.height } });

    test(`AC12 keeps the widths of the fields at ${width}px when the error of the pickup time shows`, async ({
      page,
    }) => {
      await openHome(page);
      const bar = messageBar(page);
      const fields = bar.locator('.ld-search__field');
      const widths = () =>
        fields.evaluateAll((all) =>
          all.map((field) => Math.round(field.getBoundingClientRect().width)),
        );
      await bar.getByLabel('Pickup time (VN time)').fill(vietnamTime(-60));
      const before = await widths();

      await bar.getByRole('button', { name: /Message on WhatsApp/ }).click();
      await expect(pickupError(page)).toBeVisible();

      expect(await widths()).toEqual(before);
    });
  });
}

// Bug PCAR-103: a long text of From ran under the swap button, and in Firefox it was cut with no ellipsis.
const LONG_PLACE = 'Da Nang International Airport, international arrivals hall, door number 3';
/** The swap button lies between From and To, side by side: in the 2 × 2 grid from 420px, in the one row from 900px. */
const SIDE_BY_SIDE_WIDTHS = [...TWO_BY_TWO_WIDTHS, ...ONE_ROW_WIDTHS] as const;
/**
 * Firefox 151 and 152 draw no ellipsis in an input at all: a bug of the browser, fixed in 153 for a placeholder and in
 * 154 and ESR 153 for a value (bugzilla.mozilla.org, 2045660 and 2047669). No CSS of the page brings it back there.
 */
const FIREFOX_WITHOUT_ELLIPSIS = [151, 152];

/**
 * Whether the browser draws an ellipsis in a field: its picture then differs from the one with the text just clipped.
 * The clipped picture is taken twice, so a page that still changes on its own does not pass for an ellipsis.
 */
async function drawsEllipsis(input: Locator): Promise<boolean> {
  const picture = () => input.screenshot({ animations: 'disabled' });
  const setTextOverflow = (value: string) =>
    input.evaluate((element, textOverflow) => {
      (element as HTMLElement).style.textOverflow = textOverflow;
    }, value);
  await setTextOverflow('clip');
  const clipped = await picture();
  await setTextOverflow('');
  const drawn = await picture();
  await setTextOverflow('clip');
  expect((await picture()).equals(clipped), 'the clipped field stays the same').toBe(true);
  await setTextOverflow('');
  return !drawn.equals(clipped);
}

for (const engine of Object.keys(ENGINES) as Engine[]) {
  test.describe(`AC12 ${engine} long places @local`, () => {
    test.describe.configure({ timeout: 180_000 });

    test(`AC12 ${engine} keeps the text of From and To clear of the swap button`, async ({}, testInfo) => {
      const browser = await ENGINES[engine].launch();
      try {
        const { baseURL, httpCredentials } = testInfo.project.use;
        const context = await newEngineContext(browser, {
          viewport: DESKTOP,
          ...(baseURL ? { baseURL } : {}),
          ...(httpCredentials ? { httpCredentials } : {}),
        });
        const page = await context.newPage();
        await openHome(page, '/en', 90_000);
        const bar = messageBar(page);

        for (const width of SIDE_BY_SIDE_WIDTHS) {
          await page.setViewportSize({ width, height: DESKTOP.height });
          const from = await bar.getByRole('combobox', { name: 'From' }).boundingBox();
          const swap = await bar.getByRole('button', { name: 'Swap From and To' }).boundingBox();
          const to = await bar.getByRole('combobox', { name: 'To' }).boundingBox();
          if (!from || !swap || !to)
            throw new Error(`From, To or the swap is not drawn at ${width}px`);

          expect(from.x + from.width, `From at ${width}px`).toBeLessThanOrEqual(swap.x);
          expect(to.x, `To at ${width}px`).toBeGreaterThanOrEqual(swap.x + swap.width);

          // From and To are as wide as each other, and the button sits on the line between them (USR-HOME01.24).
          const [fromField, toField] = await bar.locator('.ld-search__field').evaluateAll((all) =>
            all.slice(0, 2).map((field) => {
              const { left, right, width: fieldWidth } = field.getBoundingClientRect();
              return { left, right, width: fieldWidth };
            }),
          );
          if (!fromField || !toField) throw new Error(`From or To is not drawn at ${width}px`);
          expect(
            Math.abs(fromField.width - toField.width),
            `From and To at ${width}px`,
          ).toBeLessThanOrEqual(1);
          expect(
            Math.abs(swap.x + swap.width / 2 - (fromField.right + toField.left) / 2),
            `the swap at ${width}px`,
          ).toBeLessThanOrEqual(1);
        }
      } finally {
        await browser.close();
      }
    });

    test(`AC12 ${engine} shows a long place from its start once the guest leaves the field`, async ({}, testInfo) => {
      const browser = await ENGINES[engine].launch();
      try {
        const { baseURL, httpCredentials } = testInfo.project.use;
        const context = await newEngineContext(browser, {
          viewport: { width: 900, height: DESKTOP.height },
          ...(baseURL ? { baseURL } : {}),
          ...(httpCredentials ? { httpCredentials } : {}),
        });
        const page = await context.newPage();
        await openHome(page, '/en', 90_000);

        for (const name of ['From', 'To']) {
          const input = messageBar(page).getByRole('combobox', { name });
          await input.click();
          await page.keyboard.type(LONG_PLACE);
          // Firefox scrolls to the caret in the frame after a key, and no guest leaves the field within that frame.
          await page.evaluate(
            () =>
              new Promise((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(resolve));
              }),
          );
          await page.keyboard.press('Tab');

          await expect(input).toHaveValue(LONG_PLACE);
          expect(await input.evaluate((element) => element.scrollLeft), name).toBe(0);
        }
      } finally {
        await browser.close();
      }
    });

    test(`AC12 ${engine} ends a placeholder or a value wider than From and To in an ellipsis`, async ({}, testInfo) => {
      const browser = await ENGINES[engine].launch();
      try {
        const noEllipsis =
          engine === 'firefox' &&
          FIREFOX_WITHOUT_ELLIPSIS.includes(Number.parseInt(browser.version(), 10));
        test.skip(noEllipsis, 'reason: Mozilla bugs 2045660 and 2047669, in Firefox 151 and 152');
        const { baseURL, httpCredentials } = testInfo.project.use;
        const context = await newEngineContext(browser, {
          viewport: { width: 900, height: DESKTOP.height },
          ...(baseURL ? { baseURL } : {}),
          ...(httpCredentials ? { httpCredentials } : {}),
        });
        const page = await context.newPage();
        // Less motion makes the bar solid (AC1), so the photo behind it never shows in the pictures of the fields.
        await page.emulateMedia({ reducedMotion: 'reduce' });
        for (const path of ['/en', '/ko']) {
          await openHome(page, path, 90_000);
          await page.evaluate(async () => {
            await document.fonts.ready;
          });
          for (const name of ['from', 'to']) {
            const input = anyBar(page).locator(`input[name="${name}"]`);
            expect(await drawsEllipsis(input), `the placeholder of ${name} on ${path}`).toBe(true);
            await input.fill(LONG_PLACE);
            // A browser shows the end of the text, not the ellipsis, in the field the guest types in.
            await input.blur();
            expect(await drawsEllipsis(input), `the value of ${name} on ${path}`).toBe(true);
          }
        }
      } finally {
        await browser.close();
      }
    });
  });
}

// A web of its own on a stub api: the steps below run in order on the same server, and the build takes a while.
const PORTS = STUB_SITE_PORTS.messageBar;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** The configuration of the stub api, with the WhatsApp value of each step. */
const settingsWith = (whatsapp: string | undefined) => ({
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels:
    whatsapp === undefined ? { phone: '15555550102' } : { whatsapp, phone: '15555550102' },
  updatedAt: '2026-12-16T10:00:00Z',
});

test.describe('AC10 and AC4 on a stub api @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });
  test.use({ viewport: PHONE });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: settingsWith(undefined) });
    api.setRouteListMode({
      kind: 'answer',
      bodyOf: (locale) => ({ locale, vndPerUsd: null, localesWithRoutes: [], routes: [] }),
    });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** Calls the webhook of the web as the api does when the settings change: the tag `brand`, with the secret. */
  async function revalidateSettings(page: Page): Promise<void> {
    const webhook = await page.request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: ['brand'] },
    });
    expect(webhook.status()).toBe(200);
  }

  /** Waits until /en shows the bar, or does not, as the web reads the api again after the webhook. */
  async function expectBar(page: Page, count: 0 | 1): Promise<void> {
    await expect
      .poll(
        async () => {
          await page.goto(`${WEB_URL}/en`);
          return messageBar(page).count();
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toBe(count);
  }

  /** The hero of PCAR-8 with no bar: text from 300px, then the band of 380px at the bottom under the lead. */
  async function expectHeroAsBefore(page: Page) {
    const hero = page.locator('main section').first();
    const heroBox = await hero.boundingBox();
    expect(heroBox?.height).toBeGreaterThanOrEqual(844);
    expect((await page.getByText('Da Nang · Hoi An · Hue').boundingBox())?.y).toBe(300);
    const lead = await page.getByText(/^Airport transfers/).boundingBox();
    // The bottom padding of PCAR-8 is the band of 380px: the hero ends there under the lead.
    expect(
      (heroBox?.y ?? 0) + (heroBox?.height ?? 0) - ((lead?.y ?? 0) + (lead?.height ?? 0)),
    ).toBe(380);
    await expect(hero.locator('[data-message-bar]')).toBeHidden();
  }

  test('AC10 shows no bar, and the hero as before the Epic, when WhatsApp has no value', async ({
    page,
  }) => {
    await expectBar(page, 0);

    await expectHeroAsBefore(page);
  });

  test('AC10 shows no bar when the value of WhatsApp is no E.164 number', async ({ page }) => {
    api?.setMode({ kind: 'answer', body: settingsWith('+84 905 123 456') });
    await revalidateSettings(page);
    await page.waitForTimeout(2_000);

    await expectBar(page, 0);
    await expectHeroAsBefore(page);
  });

  for (const viewport of [PHONE, DESKTOP]) {
    test(`AC1 at ${viewport.width} px, nothing of the bar moves while the page loads, on a production build`, async ({
      page,
    }) => {
      api?.setMode({ kind: 'answer', body: settingsWith('15555550100') });
      await revalidateSettings(page);
      await expectBar(page, 1);
      await page.setViewportSize(viewport);
      await watchBarShifts(page);

      await page.goto(`${WEB_URL}/en`);
      await expect(anyBar(page).locator('button[type="submit"]')).toHaveCount(1);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1_000);

      expect(await barShifts(page)).toEqual([]);
    });
  }

  test('AC4 shows the bar with no suggestion when the language has no visible route', async ({
    page,
  }) => {
    api?.setMode({ kind: 'answer', body: settingsWith('15555550100') });
    await revalidateSettings(page);

    await expectBar(page, 1);
    const from = messageBar(page).getByRole('combobox', { name: 'From' });
    await expect(
      page.locator(`datalist[id="${await from.getAttribute('list')}"] option`),
    ).toHaveCount(0);
    await from.fill('Hoi An');
    await expect(from).toHaveValue('Hoi An');
  });
});
