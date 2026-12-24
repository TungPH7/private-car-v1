import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { leadsOf, linkOf, messageOf, openedTabs, stubChats } from './support/chats';
import { collectErrors, type Engine, ENGINES, newEngineContext } from './support/engines';
import { test } from './support/fixtures';
import { isGoogle } from './support/google';

// Epic PCAR-104, Story PCAR-118. The page of the hourly car hire /{locale}/hourly-car-hire (USR-TRIP03): the packages in
// the order of the admin with the prices of each car, the service area and what the price includes, all in the HTML of
// the server (AC11); its link on the list of day trips (AC1) and the main menu (AC3); and its WhatsApp form, whose field
// Package decides the cars (AC12), in Chromium, Firefox and WebKit, on a phone and a desktop (AC13). The SEO, the
// sitemap, the state with no package and the page with no WhatsApp number are hourly-car-hire-seo.spec.ts; raw keys,
// axe, the focus rings and the touch targets are day-trips-accessibility.spec.ts. The date by the time zone of the
// device is the same form in day-trip-booking.spec.ts.
//
// The tests are tagged @local: they need an api with the data of the dev profile (PCAR-110), with WhatsApp 15555550100:
// 4 hours and 50 km with every price, then 8 hours and 100 km with a 4-seat price only, at 26,000 VND for 1 USD.

const PATH = '/hourly-car-hire';
const WHATSAPP_URL = 'https://wa.me/15555550100';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** Before the date of the example of the SPEC, 15/12/2026, so it is no date that has passed. */
const BEFORE_THE_EXAMPLE = new Date('2026-12-10T10:00:00+07:00');

const bookingForm = (page: Page): Locator => page.locator('form.ld-booking');
const packageField = (page: Page): Locator => bookingForm(page).locator('select');
const dateField = (page: Page): Locator => bookingForm(page).locator('input[type="date"]');
const cars = (page: Page): Locator => bookingForm(page).locator('.ld-choice__option');
const submitButton = (page: Page): Locator => bookingForm(page).locator('button[type="submit"]');

/** Opens the page in a language and waits for hydration, when the button of the form sends it. */
async function openHourly(page: Page, locale: string, timeout = 60_000): Promise<void> {
  const response = await page.goto(`/${locale}${PATH}`);
  expect(response?.status()).toBe(200);
  await expect(submitButton(page)).toHaveCount(1, { timeout });
}

/** Presses the button, waits for the one tab it opens at WhatsApp, and gives the lines of the message. */
async function send(page: Page, tabs: string[]): Promise<string[]> {
  await submitButton(page).click();
  await expect.poll(() => tabs.map(linkOf), { timeout: 15_000 }).toEqual([WHATSAPP_URL]);
  return messageOf(tabs[0])?.split('\n') ?? [];
}

/** Each package: its name, then each car with its lines, as plain text. */
async function packagesOf(page: Page): Promise<{ name: string; cars: string[][] }[]> {
  return page.locator('.ld-package').evaluateAll((cards) => {
    const text = (element: Element | null) => (element?.textContent ?? '').replace(/\s/g, ' ');
    return cards.map((card) => ({
      name: text(card.querySelector('h3')),
      cars: Array.from(card.querySelectorAll('.ld-package__car'), (car) =>
        Array.from(car.querySelectorAll('dt, dd:not(.ld-package__extras), p'), text),
      ),
    }));
  });
}

const SEED_EN = [
  {
    name: '4 hours · up to 50 km',
    cars: [
      [
        '4 seats',
        '800,000 VND',
        '~$31',
        'Fits up to 3 passengers',
        'Extra hour 150,000 VND (~$6)',
        'Extra km 8,000 VND (~$0.31)',
      ],
      [
        '7 seats',
        '1,000,000 VND',
        '~$38',
        'Fits up to 6 passengers',
        'Extra hour 200,000 VND (~$8)',
        'Extra km 10,000 VND (~$0.38)',
      ],
    ],
  },
  {
    name: '8 hours · up to 100 km',
    cars: [['4 seats', '1,300,000 VND', '~$50', 'Fits up to 3 passengers']],
  },
];

const SEED_VI = [
  {
    name: '4 giờ · tối đa 50 km',
    cars: [
      [
        'Xe 4 chỗ',
        '800.000 VND',
        '~$31',
        'Hợp cho tối đa 3 khách',
        'Mỗi giờ vượt 150.000 VND (~$6)',
        'Mỗi km vượt 8.000 VND (~$0,31)',
      ],
      [
        'Xe 7 chỗ',
        '1.000.000 VND',
        '~$38',
        'Hợp cho tối đa 6 khách',
        'Mỗi giờ vượt 200.000 VND (~$8)',
        'Mỗi km vượt 10.000 VND (~$0,38)',
      ],
    ],
  },
  {
    name: '8 giờ · tối đa 100 km',
    cars: [['Xe 4 chỗ', '1.300.000 VND', '~$50', 'Hợp cho tối đa 3 khách']],
  },
];

test.describe('the hourly car hire on the seed @local', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const [locale, seed] of [
    ['en', SEED_EN],
    ['vi', SEED_VI],
  ] as const) {
    test(`AC11 at 390 px on /${locale}, each package has the prices of its cars only, in VND and USD, in the order of the admin`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE);
      const errors = collectErrors(page);

      await openHourly(page, locale);

      expect(await packagesOf(page)).toEqual(seed);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      expect(errors).toEqual([]);
    });
  }

  test('AC11 the page has the service area, what the guest chooses, and what the price includes and does not', async ({
    page,
  }) => {
    await openHourly(page, 'en');

    await expect(page.getByRole('list', { name: 'Service area' }).getByRole('listitem')).toHaveText(
      ['Hue', 'Da Nang', 'Hoi An'],
    );
    await expect(page.getByText(/then go wherever you like in the area/)).toBeVisible();
    await expect(page.getByText('Price per car, not per person.')).toBeVisible();
    const lists = page.getByRole('region', { name: "What's included" }).getByRole('list');
    await expect(lists.nth(0).getByRole('listitem')).toHaveText([
      'Private car and driver',
      'Fuel',
      'Tolls and parking fees',
    ]);
    await expect(lists.nth(1).getByRole('listitem')).toHaveText([
      'Entrance tickets',
      'Meals and drinks',
      'Tour guide',
      'Extra hours or extra kilometres',
    ]);
  });

  test.describe('with no JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('AC11 with no JavaScript, the packages, the texts and the form are in the page, its button a link to WhatsApp', async ({
      page,
    }) => {
      await page.goto(`/vi${PATH}`);

      // With no script to run, the page is read through locators rather than evaluated.
      await expect(page.locator('.ld-package h3')).toHaveText(SEED_VI.map(({ name }) => name));
      await expect(page.locator('.ld-package').first()).toContainText('(~$0,31)');
      await expect(page.getByRole('list', { name: 'Khu vực phục vụ' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Giá đã gồm gì' })).toBeVisible();
      await expect(packageField(page).locator('option')).toHaveText(
        SEED_VI.map(({ name }) => name),
      );
      await expect(bookingForm(page).getByRole('link')).toHaveAttribute('href', WHATSAPP_URL);
    });
  });

  test('AC1 the link under the cards of the list of day trips opens the page in the same language', async ({
    page,
  }) => {
    await page.goto('/vi/day-trips');

    await page
      .getByRole('main')
      .getByRole('link', { name: 'Thuê xe theo giờ Thuê xe có tài xế và tự chọn nơi muốn đi' })
      .click();

    await page.waitForURL(`**/vi${PATH}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thuê xe theo giờ có tài xế');
  });

  test('AC3 "Day trips" of the main menu is current on the page', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/en${PATH}`);

    await expect(
      page.getByRole('navigation', { name: 'Main' }).locator('[aria-current]'),
    ).toHaveText(['Day trips']);
  });

  for (const [width, columns] of [
    [390, 1],
    [768, 1],
    [900, 2],
    [1440, 2],
  ] as const) {
    test(`AC11 at ${width} px, the packages are in ${columns === 1 ? 'one column' : 'two columns'}, and no price is wider than its car`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const locale of ['en', 'vi', 'fr']) {
        await page.goto(`/${locale}${PATH}`);
        const { lefts, wider } = await page.evaluate(() => {
          const wide: string[] = [];
          for (const car of document.querySelectorAll('.ld-package__car')) {
            const style = getComputedStyle(car);
            const right = car.getBoundingClientRect().right - parseFloat(style.paddingRight);
            for (const cell of car.querySelectorAll('dt, dd, p, span')) {
              const range = document.createRange();
              range.selectNodeContents(cell);
              if (range.getBoundingClientRect().right > right + 0.5) {
                wide.push(cell.textContent ?? '');
              }
            }
          }
          const cards = Array.from(document.querySelectorAll('.ld-package'));
          return {
            lefts: new Set(cards.map((card) => Math.round(card.getBoundingClientRect().left))).size,
            wider: wide,
          };
        });
        expect(lefts, locale).toBe(columns);
        expect(wider, locale).toEqual([]);
      }
    });
  }
});

test.describe('the WhatsApp form of the hourly car hire on the seed @local', () => {
  test.describe.configure({ timeout: 120_000 });

  test.beforeEach(async ({ context, page }) => {
    await stubChats(context);
    await page.clock.setFixedTime(BEFORE_THE_EXAMPLE);
  });

  test('AC12 opens WhatsApp on /vi with the example of the SPEC, word for word', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openHourly(page, 'vi');
    const form = page.getByRole('form', { name: 'Đặt một gói' });

    await form.getByLabel('Gói').selectOption('4 giờ · tối đa 50 km');
    await form.getByLabel('Ngày (không bắt buộc)').fill('2026-12-15');
    await expect(form.getByRole('spinbutton', { name: 'Số khách' })).toHaveValue('2');
    await form.getByText('Xe 7 chỗ', { exact: true }).click();

    expect(await send(page, tabs)).toEqual([
      'Xin chào Lantern Drivers, tôi muốn thuê xe theo giờ:',
      '• Gói: 4 giờ, tối đa 50 km',
      '• Ngày: 15/12/2026',
      '• Số khách: 2',
      '• Loại xe: Xe 7 chỗ',
      'Hourly car hire request: 4 hours up to 50 km, 15 Dec 2026, 2 passengers, 7-seat car.',
    ]);
  });

  test('AC12 the first package is chosen, and the package of 8 hours leaves the 4-seat car only', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openHourly(page, 'vi');
    await expect(packageField(page).locator('option:checked')).toHaveText('4 giờ · tối đa 50 km');
    await expect(cars(page)).toHaveText(['Xe 4 chỗ', 'Xe 7 chỗ']);
    await cars(page).last().click();
    const heightBefore = (await bookingForm(page).boundingBox())?.height;

    await packageField(page).selectOption('8 giờ · tối đa 100 km');

    await expect(cars(page)).toHaveText(['Xe 4 chỗ']);
    await expect(bookingForm(page).getByRole('radio')).toBeChecked();
    await expect(bookingForm(page).getByRole('status')).toHaveText('Đã cập nhật các loại xe');
    // The row of the cars keeps its height, so nothing under it moves (CLS of the SEO section).
    expect((await bookingForm(page).boundingBox())?.height).toBe(heightBefore);

    expect(await send(page, tabs)).toEqual([
      'Xin chào Lantern Drivers, tôi muốn thuê xe theo giờ:',
      '• Gói: 8 giờ, tối đa 100 km',
      '• Ngày: ',
      '• Số khách: 2',
      '• Loại xe: Xe 4 chỗ',
      'Hourly car hire request: 8 hours up to 100 km, 2 passengers, 4-seat car.',
    ]);
  });

  test('AC12 a date that has passed is refused, and WhatsApp does not open', async ({
    page,
    context,
  }) => {
    const tabs = openedTabs(context);
    await openHourly(page, 'en');

    await dateField(page).fill('2026-12-09');
    await submitButton(page).click();

    await expect(bookingForm(page).getByRole('alert')).toBeVisible();
    await expect(dateField(page)).toBeFocused();
    // The click starts the Google tag, which would have sent an event it held by now.
    await page.waitForTimeout(1_000);
    expect(tabs).toEqual([]);
    expect(await leadsOf(page)).toEqual([]);
  });

  test('AC12 the passengers stay between 1 and 20', async ({ page }) => {
    await openHourly(page, 'en');
    const count = bookingForm(page).getByRole('spinbutton', { name: 'Passengers' });

    await count.fill('25');
    await count.blur();
    await expect(count).toHaveValue('20');
    await count.fill('0');
    await count.blur();
    await expect(count).toHaveValue('1');
  });

  test('AC12 sends generate_lead with whatsapp and hourly_hire_form, and nothing the guest entered', async ({
    page,
    context,
  }) => {
    const toGoogle: string[] = [];
    context.on('request', (request) => {
      if (isGoogle(request.url())) toGoogle.push(`${request.url()} ${request.postData() ?? ''}`);
    });
    const tabs = openedTabs(context);
    await openHourly(page, 'en');
    await dateField(page).fill('2026-12-15');

    await send(page, tabs);

    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'whatsapp', lead_location: 'hourly_hire_form' }]);
    const dataLayer = await page.evaluate(() =>
      JSON.stringify((window as unknown as { dataLayer?: unknown }).dataLayer ?? []),
    );
    for (const sent of [dataLayer, ...toGoogle]) {
      expect(sent).not.toMatch(/2026-12-15|15 Dec|wa\.me|7-seat|4-seat|passengers|50 km/i);
    }
  });

  test('AC13 the form is across the column on two rows from 900 px, and in one column below it', async ({
    page,
  }) => {
    const topsOf = () =>
      bookingForm(page).evaluate((form) => {
        const boxOf = (selector: string) =>
          (form.querySelector(selector) as Element).getBoundingClientRect();
        return {
          package: boxOf('select').top,
          date: boxOf('input[type="date"]').top,
          submitBottom: boxOf('button[type="submit"]').bottom,
          carBottom: boxOf('.ld-choice').bottom,
          submitTop: boxOf('button[type="submit"]').top,
        };
      });

    for (const width of [900, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await openHourly(page, 'en');
      const tops = await topsOf();
      expect(tops.date, `the first row at ${width} px`).toBe(tops.package);
      expect(tops.submitBottom, `the second row at ${width} px`).toBeCloseTo(tops.carBottom, 0);
    }
    await page.setViewportSize(PHONE);
    const tops = await topsOf();
    expect(tops.date).toBeGreaterThan(tops.package);
    expect(tops.submitTop).toBeGreaterThan(tops.carBottom);
  });

  for (const locale of ['en', 'vi', 'ko', 'zh', 'ja', 'fr']) {
    test(`AC13 at 320 px on /${locale}, the page fits the screen, and the cars are on one row`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await openHourly(page, locale);

      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      const tops = await cars(page).evaluateAll((options) =>
        options.map((option) => option.getBoundingClientRect().top),
      );
      expect(new Set(tops).size).toBe(1);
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
          await openHourly(page, 'en', 90_000);

          const form = page.getByRole('form', { name: 'Book a package' });
          const packages = form.getByRole('combobox', { name: 'Package' });
          const four = form.getByRole('radio', { name: '4 seats' });
          const seven = form.getByRole('radio', { name: '7 seats' });

          await packages.selectOption('8 hours · up to 100 km');
          await expect(seven).toHaveCount(0);
          await packages.selectOption('4 hours · up to 50 km');
          await form.getByLabel('Date (optional)').fill('2026-12-15');
          await form.getByRole('button', { name: 'More passengers' }).click();
          await expect(form.getByRole('spinbutton', { name: 'Passengers' })).toHaveValue('3');
          await four.focus();
          await page.keyboard.press('ArrowDown');
          await expect(seven).toBeChecked();
          await form
            .getByRole('button', { name: 'Message on WhatsApp (opens in a new tab)' })
            .focus();
          await page.keyboard.press('Enter');

          await expect.poll(() => tabs.map(linkOf), { timeout: 15_000 }).toEqual([WHATSAPP_URL]);
          expect(messageOf(tabs[0])).toBe(
            [
              "Hello Lantern Drivers, I'd like to hire a car by the hour:",
              '• Package: 4 hours, up to 50 km',
              '• Date: 15 Dec 2026',
              '• Passengers: 3',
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
