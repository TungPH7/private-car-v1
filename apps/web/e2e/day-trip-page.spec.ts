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
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-104 (Story PCAR-112, Sub-task PCAR-114). The page of a tour /{locale}/day-trips/{slug} (USR-TRIP02): the
// first screen of a phone, the price cards, and what the price includes (AC4); the summary sentence, the itinerary and
// the HTML with no JavaScript (AC5); and the answers while the api is down (NFR3). Its SEO is day-trip-page-seo.spec.ts.
//
// The tests on the seed are tagged @local: they need an api with the data of the dev profile (PCAR-110), which the apps
// this machine starts have. The others run on a web of their own, on a stub api the test drives, which passes the
// images on to the api of this machine.

/** A phone of 390 px, as in AC4. */
const PHONE = { width: 390, height: 844 };

/** The sentence of the SEO section of the SPEC for Hue City Tour – 3 Sites, at the rate of 26,000 VND of the seed. */
const HUE_CITY_TOUR_SENTENCE =
  'Private day trip from Hue: ≈ 8 hours, including Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price from 700,000 VND (~$27) per car, in a 4- or 7-seat car.';

const PRICE_NOTE =
  'Price per car, not per person. The price covers the car and driver; entrance tickets and a tour guide are not included.';

/** Text with the spaces of Intl as plain spaces. */
function plain(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** The text of the elements of a locator, each on one line. */
async function textsOf(locator: Locator): Promise<string[]> {
  return (await locator.allTextContents()).map(plain);
}

/** The "from" price of the top of the page. */
const fromPrice = (page: Page): Locator => page.locator('.ld-price-chip');

/** A section of the page by its H2. */
const section = (page: Page, name: string): Locator =>
  page.getByRole('region', { name, exact: true });

/** The rows of the itinerary, in their order. */
const itineraryRows = (page: Page): Locator => page.locator('ol.ld-timeline > li');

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

/** Whether an image has loaded. */
function isLoaded(image: Locator): Promise<boolean> {
  return image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
}

test.describe('the page of a tour on the seed @local', () => {
  test('AC4 at 390 px, the first screen has the cover, the one H1, the duration, the hotel pickup and the "from" price with USD', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    const errors = collectErrors(page);

    const response = await page.goto('/en/day-trips/hue-city-tour-3-sites');

    expect(response?.status()).toBe(200);
    const cover = page.getByRole('img', { name: 'Hue City Tour – 3 Sites' });
    await expect.poll(() => isLoaded(cover)).toBe(true);
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveText('Hue City Tour – 3 Sites');
    expect(plain(await fromPrice(page).innerText())).toBe('from 700,000 VND (~$27)');
    const duration = page.getByText('≈ 8 hours', { exact: true });
    const pickup = page.getByText('Hotel pickup in Hue', { exact: true });
    for (const part of [cover, h1, fromPrice(page), duration, pickup]) {
      expect(await inFirstScreen(part, PHONE.height)).toBe(true);
    }
    expect(errors).toEqual([]);
  });

  test('AC4 the Vietnamese page writes the pickup and the prices in Vietnamese', async ({
    page,
  }) => {
    await page.goto('/vi/day-trips/hue-city-tour-3-diem');

    await expect(page.getByText('Đón tại khách sạn ở Huế', { exact: true })).toBeVisible();
    expect(plain(await fromPrice(page).innerText())).toBe('từ 700.000 VND (~$27)');
    expect(await priceCards(page)).toEqual([
      ['Xe 4 chỗ', '700.000 VND', '~$27', 'Hợp cho tối đa 3 khách'],
      ['Xe 7 chỗ', '800.000 VND', '~$31', 'Hợp cho tối đa 6 khách'],
    ]);
  });

  test('AC4 a tour with no cover shows the ld-photo placeholder, with no broken image and no error', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    const errors = collectErrors(page);

    const response = await page.goto('/en/day-trips/hue-city-tour-5-sites');

    expect(response?.status()).toBe(200);
    await expect(page.locator('main img[fetchpriority="high"]')).toHaveCount(0);
    const placeholder = page.getByRole('main').locator('[aria-hidden="true"]').first();
    expect(await inFirstScreen(placeholder, PHONE.height)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('AC4 the prices have a card per car with a price, VND, USD and how many it fits, and the note under them', async ({
    page,
  }) => {
    await page.goto('/en/day-trips/hue-city-tour-3-sites');

    expect(await priceCards(page)).toEqual([
      ['4 seats', '700,000 VND', '~$27', 'Fits up to 3 passengers'],
      ['7 seats', '800,000 VND', '~$31', 'Fits up to 6 passengers'],
    ]);
    await expect(section(page, 'Prices by car').getByText(PRICE_NOTE)).toBeVisible();
  });

  test('AC4 a tour with the price of a 4-seat car only has one card, and names that car only', async ({
    page,
  }) => {
    await page.goto('/en/day-trips/da-nang-marble-mountains-tour');

    const cards = await priceCards(page);
    expect(cards).toHaveLength(1);
    expect(cards[0]?.[0]).toBe('4 seats');
    await expect(page.getByRole('main').getByText(/in a 4-seat car\.$/)).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText(/7 seats|7-seat|(?<![\d.,])0\sVND/);
  });

  test('AC4 what the price includes and does not are two lists, in the order of the admin, each line with its mark', async ({
    page,
  }) => {
    await page.goto('/vi/day-trips/hue-dmz-tour');

    const columns = page.locator('.ld-checklist__col');
    await expect(columns).toHaveCount(2);
    expect(await textsOf(columns.first().getByRole('listitem'))).toEqual([
      'Xe riêng và tài xế',
      'Xăng, phí cầu đường và đỗ xe',
      'Nước uống đóng chai',
    ]);
    expect(await textsOf(columns.last().getByRole('listitem'))).toEqual([
      'Vé tham quan và hướng dẫn viên',
      'Bữa ăn',
    ]);
    await expect(columns.getByRole('listitem').locator('svg')).toHaveCount(5);
  });

  test('AC5 the summary sentence, the intro, the itinerary, the prices and both lists are in the HTML of the server', async ({
    request,
  }) => {
    const html = plain(await (await request.get('/en/day-trips/hue-city-tour-3-sites')).text());

    const order = [
      'Hue City Tour – 3 Sites</h1>',
      HUE_CITY_TOUR_SENTENCE,
      'The shortest of our three Hue city tours',
      'Itinerary</h2>',
      'Thien Mu Pagoda</h3>',
      'Prices by car</h2>',
      '800,000 VND',
      PRICE_NOTE,
      'ld-checklist__list--excluded',
    ].map((text) => html.indexOf(text));
    expect(order).not.toContain(-1);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
  });

  test.describe('with no JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('AC5 with no JavaScript, the page shows the itinerary, the prices and both lists', async ({
      page,
    }) => {
      await page.goto('/vi/day-trips/hue-dmz-tour');

      expect(await textsOf(itineraryRows(page))).toEqual([
        '07:00 · Đón tại khách sạn',
        '09:00cầu Hiền LươngCây cầu bắc qua sông Bến Hải, từng chia cắt hai miền Nam Bắc tới năm 1975.',
        '10:30địa đạo Vịnh Mốc',
        '12:30 · Ăn trưa',
        '17:00 · Về khách sạn',
      ]);
      await expect(itineraryRows(page).first()).toBeVisible();
      await expect(page.locator('.ld-price-card')).toHaveCount(2);
      await expect(page.locator('.ld-checklist__col')).toHaveCount(2);
    });
  });

  test('AC5 the car of the itinerary drives with the scroll, and stays still when the device reduces motion', async ({
    page,
  }) => {
    const car = section(page, 'Itinerary').locator('.ld-timeline__car');
    const animationOf = () =>
      car.evaluate((element) => {
        const { animationName, animationTimeline } = getComputedStyle(element);
        return { animationName, animationTimeline };
      });

    await page.goto('/en/day-trips/hue-dmz-tour');
    expect(await animationOf()).toEqual({
      animationName: 'ld-timeline-drive',
      animationTimeline: 'view()',
    });

    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect((await animationOf()).animationName).toBe('none');
  });

  for (const locale of ['en', 'ko', 'zh', 'ja']) {
    test(`AC5 on /${locale}, the dashed line runs along the itinerary, and the dot of a free text sits on its line`, async ({
      page,
    }) => {
      await page.goto(`/${locale}/day-trips/hue-dmz-tour`);

      const { lineHeight, listHeight, dots } = await page
        .locator('ol.ld-timeline')
        .evaluate((list) => ({
          listHeight: list.getBoundingClientRect().height,
          lineHeight: parseFloat(getComputedStyle(list, '::before').height),
          dots: Array.from(list.querySelectorAll('.ld-timeline__item--note'), (row) => {
            const dot = getComputedStyle(row, '::before');
            const text = getComputedStyle(row.firstElementChild!);
            return {
              dot: parseFloat(dot.top) + parseFloat(dot.height) / 2,
              text: parseFloat(text.lineHeight) / 2,
            };
          }),
        }));

      expect(lineHeight).toBeGreaterThan(listHeight - 40);
      expect(dots).toHaveLength(3);
      for (const { dot, text } of dots) expect(Math.abs(dot - text)).toBeLessThanOrEqual(1);
    });
  }

  for (const locale of ['en', 'ja']) {
    test(`AC4 on /${locale}, the mark of each line of the lists sits on the middle of its line`, async ({
      page,
    }) => {
      await page.goto(`/${locale}/day-trips/hue-dmz-tour`);

      const offsets = await page.locator('.ld-checklist__item').evaluateAll((items) =>
        items.map((item) => {
          const mark = item.querySelector('svg')!.getBoundingClientRect();
          const line = parseFloat(getComputedStyle(item).lineHeight);
          return mark.top + mark.height / 2 - (item.getBoundingClientRect().top + line / 2);
        }),
      );

      expect(offsets).toHaveLength(5);
      for (const offset of offsets) expect(Math.abs(offset)).toBeLessThanOrEqual(1);
    });
  }

  for (const width of [320, 390, 600, 900, 1440]) {
    test(`AC13 at ${width} px, the page does not scroll sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/fr/day-trips/hue-dmz-tour');

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

// A web of its own on a stub api: the steps below run in order on the same server, and the build takes a while.
const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;
const PORTS = STUB_SITE_PORTS.dayTripPage;
const WEB_URL = `http://localhost:${PORTS.web}`;

const SETTINGS = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { whatsapp: '15555550100', phone: '15555550102' },
  updatedAt: '2026-12-22T10:00:00Z',
};

/** The slug of the tour of the stub api, the same in every language. */
const SLUG = 'hue-tombs';

/** The three rows of AC5: a place with a photo and a time, a free text, and a place with no photo and no time. */
const THREE_ROWS = [
  {
    kind: 'PLACE',
    time: '08:00',
    place: {
      id: 'place-citadel',
      name: 'Đại Nội',
      description: 'Hoàng thành của các vua Nguyễn.',
      image: { key: '5eed0000000000000000000000000018', width: 800, height: 600 },
    },
  },
  { kind: 'TEXT', time: '12:00', text: 'Ăn trưa' },
  {
    kind: 'PLACE',
    time: null,
    place: { id: 'place-tomb', name: 'Lăng Tự Đức', description: null, image: null },
  },
];

/** The answer of `GET /api/v1/tours/{slug}?locale=` for the tour of the stub api, with a change of a test. */
function tourDetail(change: Readonly<Record<string, unknown>> = {}) {
  return (locale: string, slug: string) =>
    slug !== SLUG
      ? null
      : {
          locale,
          vndPerUsd: null,
          tour: {
            id: 'stub-tour-hue-tombs',
            slug: SLUG,
            name: 'Lăng tẩm Huế',
            startPlace: { id: 'place-hue', name: 'Huế' },
            durationMinutes: 270,
            prices: [{ vehicleType: 'seat-7', vnd: 800_000 }],
            coverImage: null,
            alternates: [{ locale, slug: SLUG }],
            nameEn: null,
            seoTitle: 'Lăng tẩm Huế bằng xe riêng',
            seoDescription: 'Lăng tẩm Huế bằng xe riêng có tài xế.',
            intro: null,
            included: ['Xe riêng và tài xế'],
            excluded: [],
            itinerary: THREE_ROWS,
            ...change,
          },
        };
}

test.describe('AC5 and NFR3 on a stub api @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api, API_URL);
    api.setMode({ kind: 'answer', body: SETTINGS });
    api.setTourMode({ kind: 'hang' });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  const URL_OF_TOUR = `${WEB_URL}/vi/day-trips/${SLUG}`;

  /** Calls the webhook of the web as the api does when a tour changes: the tag `routes`, with the secret. */
  async function revalidateTours(page: Page): Promise<void> {
    const webhook = await page.request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: ['routes'] },
    });
    expect(webhook.status()).toBe(200);
  }

  /** Waits until the page shows this many rows of itinerary, as the web reads the api again after the webhook. */
  async function expectRows(page: Page, count: number): Promise<void> {
    await expect
      .poll(
        async () => {
          const response = await page.goto(URL_OF_TOUR);
          return response?.status() === 200 ? itineraryRows(page).count() : -1;
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toBe(count);
  }

  test('NFR3 answers 500 with noindex while the web has never read the tour', async ({ page }) => {
    const response = await page.request.get(URL_OF_TOUR);

    expect(response.status()).toBe(500);
    expect(await response.text()).toMatch(/<meta name="robots" content="[^"]*noindex/);
  });

  test('AC5 the itinerary has the three rows in their order: a place with its photo, a free text, a place with the placeholder', async ({
    page,
  }) => {
    api?.setTourMode({ kind: 'answer', bodyOf: tourDetail() });
    await revalidateTours(page);
    await expectRows(page, 3);

    const rows = itineraryRows(page);
    expect(await textsOf(rows)).toEqual([
      '08:00Đại NộiHoàng thành của các vua Nguyễn.',
      '12:00 · Ăn trưa',
      'Lăng Tự Đức',
    ]);
    const photo = rows.nth(0).locator('img');
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(() => isLoaded(photo)).toBe(true);
    await expect(rows.nth(1).locator('.ld-timeline__photo')).toHaveCount(0);
    await expect(rows.nth(1).getByRole('heading')).toHaveCount(0);
    await expect(rows.nth(2).locator('img')).toHaveCount(0);
    await expect(rows.nth(2).locator('.ld-timeline__photo')).toBeVisible();
  });

  test('AC4 AC5 with no exchange rate and one car, the sentence has the VND price only and names that car', async ({
    page,
  }) => {
    await page.goto(URL_OF_TOUR);

    await expect(page.getByRole('main').getByText(/^Tour riêng trong ngày/)).toHaveText(
      'Tour riêng trong ngày từ Huế: ≈ 4 giờ 30 phút, gồm Đại Nội và Lăng Tự Đức. Giá cố định từ 800.000 VND cho cả xe, chọn xe 7 chỗ.',
    );
    await expect(page.getByRole('main')).not.toContainText('$');
  });

  test('AC4 an empty list of what the price does not include has no part of its own', async ({
    page,
  }) => {
    await page.goto(URL_OF_TOUR);

    await expect(page.locator('.ld-checklist__col')).toHaveCount(1);
    await expect(page.locator('.ld-checklist__list--excluded')).toHaveCount(0);
  });

  test('NFR3 when the api stops answering, the page answers 200 with the last tour the web read', async ({
    page,
  }) => {
    api?.setTourMode({ kind: 'hang' });
    await revalidateTours(page);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await page.goto(URL_OF_TOUR);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lăng tẩm Huế');
      await expect(itineraryRows(page)).toHaveCount(3);
    }
  });

  test('AC4 AC5 a tour with no itinerary and no line of either list has neither block', async ({
    page,
  }) => {
    api?.setTourMode({
      kind: 'answer',
      bodyOf: tourDetail({ itinerary: [], included: [], excluded: [] }),
    });
    await revalidateTours(page);
    await expectRows(page, 0);

    // Only the prices and the call to action: this api lists no tour, so no other day trip from the city either (AC21).
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
      'Giá theo xe',
      'Sẵn sàng đặt tour? Nhắn cho chúng tôi.',
    ]);
    await expect(page.locator('.ld-timeline__car')).toHaveCount(0);
  });
});
