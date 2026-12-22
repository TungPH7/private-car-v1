import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { leadsOf, linkOf, messageOf, openedTabs, stubChats } from './support/chats';
import { collectErrors, type Engine, ENGINES, newEngineContext } from './support/engines';
import { test } from './support/fixtures';
import { isGoogle } from './support/google';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-104, Story PCAR-117. The WhatsApp form of the page of a tour (USR-TRIP02.15–.20): the message it writes in
// advance in https://wa.me/<number>?text= in the language of the page, with the English summary on every page but /en
// (AC6); the date checked against today in Vietnam whatever the time zone of the device, the passengers from 1 to 20,
// the cars with a price only, its generate_lead, and no form when WhatsApp has no valid number (AC7); and the form used
// in Chromium, Firefox and WebKit, on a phone and a desktop (AC13). Raw keys, axe, the focus rings and the touch
// targets of the page with its form are in day-trips-accessibility.spec.ts.
//
// The tests are tagged @local: they need an api with the data of the dev profile (PCAR-110), with WhatsApp 15555550100.
// The test of a configuration with no WhatsApp runs on a web of its own, on a stub api the test drives.

const WHATSAPP_URL = 'https://wa.me/15555550100';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** The DMZ Tour from Hue of the seed: the same slug in every language, and the price of both cars. */
const tourPath = (locale: string) => `/${locale}/day-trips/hue-dmz-tour`;

/** Before the date of the example of the SPEC, 15/12/2026, so it is no date that has passed (AC7). */
const BEFORE_THE_EXAMPLE = new Date('2026-12-10T10:00:00+07:00');

const bookingForm = (page: Page): Locator => page.locator('form.ld-booking');
const dateField = (page: Page): Locator => bookingForm(page).locator('input[type="date"]');
const submitButton = (page: Page): Locator => bookingForm(page).locator('button[type="submit"]');
/** The error of the date: an alert of the form, not the route announcer of Next, which is an alert too. */
const dateError = (page: Page): Locator => bookingForm(page).getByRole('alert');

/** Opens the page of a tour and waits for hydration, when the button of the form sends it. */
async function openTour(page: Page, path: string, timeout = 60_000): Promise<void> {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(submitButton(page)).toHaveCount(1, { timeout });
}

/** Presses the button, waits for the one tab it opens at WhatsApp, and gives the lines of the message. */
async function send(page: Page, tabs: string[]): Promise<string[]> {
  await submitButton(page).click();
  await expect.poll(() => tabs.map(linkOf), { timeout: 15_000 }).toEqual([WHATSAPP_URL]);
  return messageOf(tabs[0])?.split('\n') ?? [];
}

test.describe('the WhatsApp form of a tour on the seed @local', () => {
  test.describe.configure({ timeout: 120_000 });

  test.beforeEach(async ({ context }) => {
    await stubChats(context);
  });

  test.describe('AC6', () => {
    test.beforeEach(async ({ page }) => {
      await page.clock.setFixedTime(BEFORE_THE_EXAMPLE);
    });

    test('AC6 opens WhatsApp on /vi with the example of the SPEC, word for word', async ({
      page,
      context,
    }) => {
      const tabs = openedTabs(context);
      await openTour(page, '/vi/day-trips/hue-city-tour-3-diem');
      const form = page.getByRole('form', { name: 'Đặt tour này' });

      await form.getByLabel('Ngày (không bắt buộc)').fill('2026-12-15');
      await expect(form.getByRole('spinbutton', { name: 'Số khách' })).toHaveValue('2');
      await form.getByText('Xe 4 chỗ', { exact: true }).click();

      expect(await send(page, tabs)).toEqual([
        'Xin chào Lantern Drivers, tôi muốn đặt tour trong ngày:',
        '• Tour: Huế City Tour – 3 Điểm',
        '• Ngày: 15/12/2026',
        '• Số khách: 2',
        '• Loại xe: Xe 4 chỗ',
        'Day trip request: Hue City Tour – 3 Sites, 15 Dec 2026, 2 passengers, 4-seat car.',
      ]);
    });

    const MESSAGES = {
      en: [
        "Hello Lantern Drivers, I'd like to book a day trip:",
        '• Tour: DMZ Tour from Hue',
        '• Date: 15 Dec 2026',
        '• Passengers: 2',
        '• Car: 7-seat car',
      ],
      ko: [
        '안녕하세요 Lantern Drivers, 당일 투어를 예약하고 싶습니다:',
        '• 투어: 후에 출발 DMZ 투어',
        '• 날짜: 2026년 12월 15일',
        '• 인원: 2',
        '• 차량: 7인승 차량',
      ],
      zh: [
        '您好 Lantern Drivers，我想预订一日游：',
        '• 一日游：顺化出发非军事区一日游',
        '• 日期：2026年12月15日',
        '• 乘客人数：2',
        '• 车型：7座车',
      ],
      ja: [
        'こんにちは Lantern Drivers、日帰りツアーを予約したいです：',
        '• ツアー：フエ発 DMZツアー',
        '• 日付：2026年12月15日',
        '• 人数：2',
        '• 車種：7人乗りの車',
      ],
      fr: [
        "Bonjour Lantern Drivers, je souhaite réserver une excursion d'une journée :",
        '• Excursion : Excursion DMZ depuis Hué',
        '• Date : 15 décembre 2026',
        '• Passagers : 2',
        '• Véhicule : voiture de 7 places',
      ],
    } as const;

    for (const [locale, lines] of Object.entries(MESSAGES)) {
      const summary =
        locale === 'en'
          ? []
          : ['Day trip request: DMZ Tour from Hue, 15 Dec 2026, 2 passengers, 7-seat car.'];
      test(`AC6 on /${locale}, every line is in the language of the page, ${locale === 'en' ? 'with no summary line' : 'then the English summary'}`, async ({
        page,
        context,
      }) => {
        const tabs = openedTabs(context);
        await openTour(page, tourPath(locale));

        await dateField(page).fill('2026-12-15');
        await bookingForm(page).locator('.ld-choice__option').last().click();

        expect(await send(page, tabs)).toEqual([...lines, ...summary]);
      });
    }
  });

  // The first and the last minute of a day in Vietnam: on a device in America it is still the day before, in Korea the
  // day has changed two hours earlier.
  for (const timezoneId of ['America/Los_Angeles', 'Asia/Seoul']) {
    test.describe(`AC7 on a device in ${timezoneId}`, () => {
      test.use({ timezoneId });

      test(`AC7 ${timezoneId} just after midnight in Vietnam, yesterday is refused in the language of the page, and today opens WhatsApp`, async ({
        page,
        context,
      }) => {
        await page.clock.setFixedTime(new Date('2026-12-15T00:00:30+07:00'));
        const tabs = openedTabs(context);
        await openTour(page, tourPath('fr'));
        const date = dateField(page);
        await expect(date).toHaveAttribute('min', '2026-12-15');

        await date.fill('2026-12-14');
        await submitButton(page).click();

        await expect(dateError(page)).toHaveText(
          "Cette date est passée. Choisissez aujourd'hui ou une date ultérieure (heure du Vietnam).",
        );
        await expect(date).toBeFocused();
        await expect(date).toHaveAttribute('aria-invalid', 'true');
        await expect(date).toHaveAccessibleDescription(/^Cette date est passée/);
        // The click starts the Google tag, which would have sent an event it held by now.
        await page.waitForTimeout(1_000);
        expect(tabs).toEqual([]);
        expect(await leadsOf(page)).toEqual([]);

        await date.fill('2026-12-15');
        await expect(dateError(page)).toHaveCount(0);
        await expect(date).not.toHaveAttribute('aria-invalid');
        expect(await send(page, tabs)).toContain('• Date : 15 décembre 2026');
      });

      test(`AC7 ${timezoneId} just before midnight in Vietnam, that day still opens WhatsApp`, async ({
        page,
        context,
      }) => {
        await page.clock.setFixedTime(new Date('2026-12-14T23:59:30+07:00'));
        const tabs = openedTabs(context);
        await openTour(page, tourPath('en'));
        await expect(dateField(page)).toHaveAttribute('min', '2026-12-14');

        await dateField(page).fill('2026-12-14');

        expect(await send(page, tabs)).toContain('• Date: 14 Dec 2026');
      });
    });
  }

  test('AC7 with no date, WhatsApp opens with an empty Date line, and a summary without the date', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openTour(page, '/vi/day-trips/hue-city-tour-3-diem');
    await expect(dateField(page)).toHaveValue('');

    expect(await send(page, tabs)).toEqual([
      'Xin chào Lantern Drivers, tôi muốn đặt tour trong ngày:',
      '• Tour: Huế City Tour – 3 Điểm',
      '• Ngày: ',
      '• Số khách: 2',
      '• Loại xe: Xe 4 chỗ',
      'Day trip request: Hue City Tour – 3 Sites, 2 passengers, 4-seat car.',
    ]);
  });

  test('AC7 the passengers start at 2 and stay between 1 and 20', async ({ page }) => {
    await openTour(page, tourPath('en'));
    const form = bookingForm(page);
    const count = form.getByRole('spinbutton', { name: 'Passengers' });
    const fewer = form.getByRole('button', { name: 'Fewer passengers' });
    const more = form.getByRole('button', { name: 'More passengers' });
    await expect(count).toHaveValue('2');

    await fewer.click();
    await expect(count).toHaveValue('1');
    await expect(fewer).toHaveAttribute('aria-disabled', 'true');
    // aria-disabled only: the button stays in the Tab order and does nothing, so a real press goes through.
    await fewer.click({ force: true });
    await expect(count).toHaveValue('1');

    await count.fill('25');
    await count.blur();
    await expect(count).toHaveValue('20');
    await expect(more).toHaveAttribute('aria-disabled', 'true');
    await more.click({ force: true });
    await expect(count).toHaveValue('20');
  });

  test('AC7 the field Car has only the cars the tour has a price for, the first one chosen', async ({
    page,
  }) => {
    await openTour(page, tourPath('en'));
    const cars = page.getByRole('group', { name: 'Car', exact: true });
    await expect(cars.locator('.ld-choice__option')).toHaveText(['4 seats', '7 seats']);
    await expect(cars.getByRole('radio', { name: '4 seats' })).toBeChecked();

    await openTour(page, '/en/day-trips/da-nang-marble-mountains-tour');
    await expect(cars.locator('.ld-choice__option')).toHaveText(['4 seats']);
    await expect(cars.getByRole('radio', { name: '4 seats' })).toBeChecked();
  });

  test('AC7 sends generate_lead with whatsapp and day_trip_form, and nothing the guest entered', async ({
    page,
    context,
  }) => {
    await page.clock.setFixedTime(BEFORE_THE_EXAMPLE);
    const toGoogle: string[] = [];
    context.on('request', (request) => {
      if (isGoogle(request.url())) toGoogle.push(`${request.url()} ${request.postData() ?? ''}`);
    });
    const tabs = openedTabs(context);
    await openTour(page, tourPath('en'));
    await dateField(page).fill('2026-12-15');
    await bookingForm(page).getByRole('spinbutton').fill('17');

    await send(page, tabs);

    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'whatsapp', lead_location: 'day_trip_form' }]);
    const dataLayer = await page.evaluate(() =>
      JSON.stringify((window as unknown as { dataLayer?: unknown }).dataLayer ?? []),
    );
    for (const sent of [dataLayer, ...toGoogle]) {
      expect(sent).not.toMatch(/2026-12-15|15 Dec|wa\.me|7-seat|4-seat|passengers/i);
    }
  });

  test.describe('with no JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('AC7 with no JavaScript, the form shows, and its button is a link to WhatsApp', async ({
      page,
    }) => {
      await page.goto(tourPath('en'));

      const link = bookingForm(page).getByRole('link', {
        name: 'Message on WhatsApp (opens in a new tab)',
      });
      await expect(link).toHaveAttribute('href', WHATSAPP_URL);
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(dateField(page)).toBeVisible();
      await expect(dateField(page)).not.toHaveAttribute('min');
    });
  });

  test('AC13 the form is beside the price cards from 900 px, and under their note below it', async ({
    page,
  }) => {
    const prices = page.getByRole('region', { name: 'Prices by car' });
    const boxOf = async (locator: Locator) => {
      const box = await locator.boundingBox();
      if (!box) throw new Error('not drawn');
      return box;
    };

    for (const width of [900, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await openTour(page, tourPath('en'));
      const card = await boxOf(prices.locator('.ld-price-card').first());
      const form = await boxOf(bookingForm(page));
      expect(form.y, `the top at ${width} px`).toBe(card.y);
      expect(form.x, `the gap at ${width} px`).toBe(card.x + card.width + 32);
    }

    await page.setViewportSize(PHONE);
    const note = await boxOf(prices.getByText(/^Price per car/));
    const form = await boxOf(bookingForm(page));
    expect(form.y).toBe(note.y + note.height + 24);
    expect(form.x).toBe(note.x);
  });

  for (const locale of ['vi', 'ko', 'zh', 'ja', 'fr']) {
    test(`AC13 at 320 px on /${locale}, the form and the error of its date fit the screen`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await openTour(page, tourPath(locale));
      await dateField(page).fill('2020-01-01');
      await submitButton(page).click();
      await expect(dateError(page)).toBeVisible();

      const wider = await bookingForm(page).evaluate((form) => {
        const { left, right } = form.getBoundingClientRect();
        return Array.from(form.querySelectorAll('*'))
          .filter((element) => {
            const box = element.getBoundingClientRect();
            return box.width > 1 && (box.left < left || box.right > right);
          })
          .map((element) => `${element.tagName}.${element.getAttribute('class') ?? ''}`);
      });
      expect(wider).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    });
  }
});

for (const engine of Object.keys(ENGINES) as Engine[]) {
  test.describe(`AC13 ${engine} @local`, () => {
    test.describe.configure({ timeout: 180_000 });

    for (const viewport of [PHONE, DESKTOP]) {
      test(`AC13 ${engine} at ${viewport.width} px: every field has a name and works, then WhatsApp opens`, async ({}, testInfo) => {
        const browser = await ENGINES[engine].launch();
        try {
          const { baseURL, httpCredentials } = testInfo.project.use;
          const context: BrowserContext = await newEngineContext(browser, {
            viewport,
            ...(baseURL ? { baseURL } : {}),
            ...(httpCredentials ? { httpCredentials } : {}),
          });
          await stubChats(context);
          const page = await context.newPage();
          await page.clock.setFixedTime(BEFORE_THE_EXAMPLE);
          const tabs = openedTabs(context);
          const errors = collectErrors(page);
          // Three engines run at once on the dev server: hydration may take longer than in the other tests.
          await openTour(page, tourPath('en'), 90_000);

          const form = page.getByRole('form', { name: 'Book this day trip' });
          const date = form.getByLabel('Date (optional)');
          const count = form.getByRole('spinbutton', { name: 'Passengers' });
          const more = form.getByRole('button', { name: 'More passengers' });
          const four = form.getByRole('radio', { name: '4 seats' });
          const seven = form.getByRole('radio', { name: '7 seats' });
          const submit = form.getByRole('button', {
            name: 'Message on WhatsApp (opens in a new tab)',
          });
          await expect(form.getByRole('group', { name: 'Passengers' })).toBeVisible();
          await expect(form.getByRole('group', { name: 'Car', exact: true })).toBeVisible();

          // A date that has passed is refused in every engine, and the focus goes back to the field.
          await date.fill('2026-12-01');
          await submit.click();
          await expect(form.getByRole('alert')).toBeVisible();
          await expect(date).toBeFocused();
          await date.fill('2026-12-15');
          await expect(form.getByRole('alert')).toHaveCount(0);

          // Mouse or touch, then the keyboard.
          await more.click();
          await expect(count).toHaveValue('3');
          await more.focus();
          await page.keyboard.press('Enter');
          await expect(count).toHaveValue('4');
          await four.focus();
          await page.keyboard.press('ArrowDown');
          await expect(seven).toBeChecked();
          await form.getByText('4 seats', { exact: true }).click();
          await expect(four).toBeChecked();
          await form.getByText('7 seats', { exact: true }).click();
          await expect(seven).toBeChecked();
          await submit.focus();
          await page.keyboard.press('Enter');

          await expect.poll(() => tabs.map(linkOf), { timeout: 15_000 }).toEqual([WHATSAPP_URL]);
          expect(messageOf(tabs[0])).toBe(
            [
              "Hello Lantern Drivers, I'd like to book a day trip:",
              '• Tour: DMZ Tour from Hue',
              '• Date: 15 Dec 2026',
              '• Passengers: 4',
              '• Car: 7-seat car',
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

// A web of its own: its stub api answers the site settings of the test, and passes the tours on to the api of this
// machine, with the seed of the dev profile.
const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;
const PORTS = STUB_SITE_PORTS.dayTripBooking;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** The configuration of the stub api: a phone number, and the WhatsApp value of each step. */
const settingsWith = (whatsapp?: string) => ({
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { phone: '15555550102', ...(whatsapp === undefined ? {} : { whatsapp }) },
  updatedAt: '2026-12-22T10:00:00Z',
});

test.describe('AC7 with a configuration of its own @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api, API_URL);
    api.setMode({ kind: 'answer', body: settingsWith('15555550100') });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** Waits until the page of the tour has the form, or has none, as the web reads the settings again. */
  async function expectForms(page: Page, count: 0 | 1): Promise<void> {
    await expect
      .poll(
        async () => {
          await page.goto(`${WEB_URL}${tourPath('en')}`);
          return bookingForm(page).count();
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toBe(count);
  }

  for (const [name, whatsapp] of [
    ['no number', undefined],
    ['a value that is no number', 'chat with us'],
  ] as const) {
    test(`AC7 with ${name} for WhatsApp, the form is gone with no empty space, and the other contact buttons stay`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE);
      api?.setMode({ kind: 'answer', body: settingsWith('15555550100') });
      await revalidateSettings(page);
      await expectForms(page, 1);
      api?.setMode({ kind: 'answer', body: settingsWith(whatsapp) });
      await revalidateSettings(page);
      await expectForms(page, 0);

      const prices = page.getByRole('region', { name: 'Prices by car' });
      await expect(prices.locator('.ld-price-card')).toHaveCount(2);
      const emptySpace = await prices.evaluate((section) => {
        const note = section.querySelector('p:not([class*="ld-"])');
        return section.getBoundingClientRect().bottom - (note?.getBoundingClientRect().bottom ?? 0);
      });
      expect(emptySpace).toBe(0);
      await expect(page.getByRole('main').locator('a[href="tel:+15555550102"]')).toBeVisible();
      await expect(page.locator('main ~ * a[href="tel:+15555550102"]').first()).toBeVisible();
      await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
    });
  }

  /** Calls the webhook of the web as the api does when the settings change: the tag `brand`, with the secret. */
  async function revalidateSettings(page: Page): Promise<void> {
    const webhook = await page.request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: ['brand'] },
    });
    expect(webhook.status()).toBe(200);
  }
});
