import { expect, type Locator, type Page } from '@playwright/test';

import { collectErrors } from './support/engines';
import { test } from './support/fixtures';

// Epic PCAR-104 (Story PCAR-109, Sub-task PCAR-111). The list of day trips /{locale}/day-trips (USR-TRIP01): one card per
// visible tour of the language, in the order of the admin, with its cover or the ld-photo placeholder, its name, the
// start city and the duration, and the price of each car that has one, in VND and USD (AC1); and the test data of the
// dev profile it shows (AC20). The link to the hourly car hire of AC1 is hourly-car-hire.spec.ts. The state with no tour
// (AC2), the SEO and the sitemap (AC9) are day-trips-seo.spec.ts; the languages and the accessibility (AC13) are
// day-trips-accessibility.spec.ts.
//
// The tests are tagged @local: they need an api with the data of the dev profile (R__seed_dev_tours.sql, PCAR-110), which
// the apps this machine starts have.

/** The H1 of the page in English, which names the list of cards. */
const H1_EN = 'Private day trips in Central Vietnam';
const H1_VI = 'Tour riêng trong ngày ở miền Trung Việt Nam';

/** The visible tours of the seed in English, in the order of the admin; Ba Na Hills is hidden. */
const SEED_TOURS_EN = [
  'Hue City Tour – 3 Sites',
  'Hue City Tour – 4 Sites',
  'Hue City Tour – 5 Sites',
  'DMZ Tour from Hue',
  'Khe Sanh Combat Base Tour from Hue',
  'My Son Sanctuary Tour from Hoi An',
  'Marble Mountains Tour from Da Nang',
];

/** The visible tours of the seed in Vietnamese: My Son has a draft vi translation only. */
const SEED_TOURS_VI = [
  'Huế City Tour – 3 Điểm',
  'Huế City Tour – 4 Điểm',
  'Huế City Tour – 5 Điểm',
  'Tour DMZ từ Huế',
  'Tour căn cứ Khe Sanh từ Huế',
  'Tour Ngũ Hành Sơn từ Đà Nẵng',
];

/** The list of cards of the page, named by its H1. */
function cardList(page: Page, name = H1_EN): Locator {
  return page.getByRole('list', { name });
}

/** The card of a tour, by its name. */
function card(page: Page, name: string): Locator {
  return page.locator('.ld-route-card', { has: page.getByRole('heading', { name, exact: true }) });
}

/** The names of the cards, in order. */
async function cardNames(page: Page, name = H1_EN): Promise<string[]> {
  return cardList(page, name).getByRole('heading', { level: 2 }).allInnerTexts();
}

/** The price columns of a card: each car, its VND price, and its USD price when there is one. */
async function priceColumns(tourCard: Locator): Promise<string[][]> {
  return tourCard
    .locator('.ld-route-card__price')
    .evaluateAll((columns) =>
      columns.map((column) =>
        Array.from(column.children).map((cell) => (cell.textContent ?? '').replace(/\s/g, ' ')),
      ),
    );
}

test.describe('the list of day trips on the seed @local', () => {
  test('AC1 at 390 px, each visible tour has a card in the order of the admin, and the page has no error', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = collectErrors(page);

    const response = await page.goto('/en/day-trips');

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(H1_EN);
    expect(await cardNames(page)).toEqual(SEED_TOURS_EN);
    expect(errors).toEqual([]);
  });

  test('AC1 at 390 px, the cards sit in one column, none wider than the screen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/en/day-trips');

    const boxes = await cardList(page)
      .locator(':scope > li')
      .evaluateAll((items) =>
        items.map((item) => item.getBoundingClientRect().toJSON() as DOMRect),
      );
    expect(new Set(boxes.map((box) => Math.round(box.left))).size).toBe(1);
    for (const box of boxes) expect(box.right).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  });

  test('AC1 every cover shows, with no broken image, and a tour with no cover has the ld-photo placeholder', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/en/day-trips');

    for (const image of await cardList(page).locator('img').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
        .toBe(true);
      await expect(image).toHaveAttribute('alt', '');
    }
    const noCover = card(page, 'Hue City Tour – 5 Sites');
    await expect(noCover.locator('img')).toHaveCount(0);
    await expect(noCover.locator('.ld-route-card__media')).toHaveAttribute('aria-hidden', 'true');
    await expect(card(page, 'Hue City Tour – 3 Sites').locator('img')).toHaveCount(1);
  });

  test('AC1 a card shows the start city and the duration, "From Hue · ≈ 8 hours"', async ({
    page,
  }) => {
    await page.goto('/en/day-trips');

    await expect(card(page, 'Hue City Tour – 3 Sites').locator('.ld-route-card__meta')).toHaveText(
      'From Hue · ≈ 8 hours',
    );
    await expect(
      card(page, 'My Son Sanctuary Tour from Hoi An').locator('.ld-route-card__meta'),
    ).toHaveText('From Hoi An · ≈ 5 hours');
  });

  test('AC1 the Vietnamese card says "Từ Huế · ≈ 8 giờ"', async ({ page }) => {
    await page.goto('/vi/day-trips');

    await expect(card(page, 'Huế City Tour – 3 Điểm').locator('.ld-route-card__meta')).toHaveText(
      'Từ Huế · ≈ 8 giờ',
    );
  });

  test('AC1 a card has no "Airport pickup" badge', async ({ page }) => {
    await page.goto('/en/day-trips');

    await expect(cardList(page).locator('.ld-route-card__badge')).toHaveCount(0);
    await expect(cardList(page).getByText('Airport pickup')).toHaveCount(0);
  });

  test('AC1 with the rate of 26,000 VND, a card shows the price of each car in VND and about how much in USD', async ({
    page,
  }) => {
    await page.goto('/en/day-trips');

    const hueCityTour = card(page, 'Hue City Tour – 3 Sites');
    expect(await priceColumns(hueCityTour)).toEqual([
      ['4 seats', '700,000 VND', '~$27'],
      ['7 seats', '800,000 VND', '~$31'],
    ]);
    await expect(hueCityTour.getByText('~$27')).toHaveAttribute(
      'aria-label',
      'about 27 US dollars',
    );

    await page.goto('/vi/day-trips');
    expect(await priceColumns(card(page, 'Huế City Tour – 3 Điểm'))).toEqual([
      ['Xe 4 chỗ', '700.000 VND', '~$27'],
      ['Xe 7 chỗ', '800.000 VND', '~$31'],
    ]);
  });

  test('AC1 a car with no price is not on the card: no empty column, "0 VND" or "Contact"', async ({
    page,
  }) => {
    await page.goto('/en/day-trips');

    const marbleMountains = card(page, 'Marble Mountains Tour from Da Nang');
    expect(await priceColumns(marbleMountains)).toEqual([['4 seats', '600,000 VND', '~$23']]);
    await expect(marbleMountains).not.toContainText(/7 seats|(?<![\d.,])0\sVND|Contact/);
  });

  test('AC1 a click anywhere on a card opens the page of its tour, by the slug of the language', async ({
    page,
  }) => {
    await page.goto('/en/day-trips');
    await expect(
      card(page, 'DMZ Tour from Hue').getByRole('link', { name: 'DMZ Tour from Hue' }),
    ).toHaveAttribute('href', '/en/day-trips/hue-dmz-tour');

    await card(page, 'Hue City Tour – 3 Sites')
      .locator('.ld-route-card__body')
      .click({ position: { x: 10, y: 10 } });

    await page.waitForURL('**/en/day-trips/hue-city-tour-3-sites');
  });

  test('AC1 the Vietnamese card links to the Vietnamese slug of the tour', async ({ page }) => {
    await page.goto('/vi/day-trips');

    await expect(
      card(page, 'Huế City Tour – 3 Điểm').getByRole('link', { name: 'Huế City Tour – 3 Điểm' }),
    ).toHaveAttribute('href', '/vi/day-trips/hue-city-tour-3-diem');
  });

  test('AC1 the page has the call to action under the cards', async ({ page }) => {
    await page.goto('/en/day-trips');

    await expect(page.getByRole('region', { name: "Can't find your day trip?" })).toBeVisible();
  });

  test('AC20 /en has the seven visible tours of the test data, with no Ba Na Hills, which is hidden', async ({
    page,
  }) => {
    await page.goto('/en/day-trips');

    expect(await cardNames(page)).toEqual(SEED_TOURS_EN);
    await expect(cardList(page)).not.toContainText('Ba Na Hills');
  });

  test('AC20 /vi has no My Son, whose vi translation is a draft, and names the DMZ and Khe Sanh tours in Vietnamese', async ({
    page,
  }) => {
    await page.goto('/vi/day-trips');

    expect(await cardNames(page, H1_VI)).toEqual(SEED_TOURS_VI);
  });
});
