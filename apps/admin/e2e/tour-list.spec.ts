import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// The Day trips page of the admin (Story PCAR-121, ADM-TRIP01 of docs/specs/PCAR-104/design.md; AC14): the item "Tour
// trong ngày" of the Content group of the sidebar, and the list of every tour with its departure city, its
// prices, Visible or Hidden and its published languages, on a desktop and on a phone, in the light and the dark mode.
// These tests only read: the order is saved by the test through the admin and the web, e2e/tour-order.spec.ts. The admin
// speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
/** The hidden tour of the seed of Development. */
const HIDDEN_TOUR = 'Tour Bà Nà Hills từ Đà Nẵng';
/** "Xuất phát: Huế · 8 giờ" under the name of a tour (ADM-TRIP01.8). */
const TOUR_SUMMARY = /^Xuất phát: .+ · (\d+ giờ( \d+ phút)?|\d+ phút)$/;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

/** The rows of the tour list, each a direct item of the list named by the H2 of its card. */
function tourRows(page: Page) {
  return page.getByRole('list', { name: 'Danh sách tour' }).locator(':scope > li');
}

/** Collects the console errors of the page from here on. */
function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

async function expectTourList(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/day-trips$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tour trong ngày');
  await expect(tourRows(page).first()).toBeVisible();
}

test('AC14 opens the Day trips page from "Tour trong ngày", after Places in the Content group of the sidebar, at 1440 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  const navigation = page
    .getByRole('complementary', { name: 'Điều hướng quản trị' })
    .getByRole('navigation');

  await expect(navigation.getByRole('group', { name: 'Nội dung' }).getByRole('link')).toHaveText([
    'Tuyến xe',
    'Địa điểm',
    'Tour trong ngày',
    'Thuê theo giờ',
    'Trang thông tin',
  ]);
  await navigation.getByRole('link', { name: 'Tour trong ngày' }).click();

  await expectTourList(page);
  await expect(navigation.getByRole('link', { name: 'Tour trong ngày' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('AC14 opens the Day trips page from "Tour trong ngày" in the drawer on a phone of 390 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  await signIn(page, baseURL);
  await page.getByRole('button', { name: 'Mở menu' }).click();
  const drawer = page.getByRole('dialog', { name: 'Điều hướng quản trị' });

  await drawer.getByRole('link', { name: 'Tour trong ngày' }).click();

  await expect(drawer).toBeHidden();
  await expectTourList(page);
  await expect(page.getByRole('banner').getByText('Tour trong ngày')).toBeVisible();
});

for (const viewport of [DESKTOP, PHONE]) {
  test(`AC14 shows every tour on a row with its name, its departure city, its two prices, Visible or Hidden and its languages, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const errors = consoleErrors(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    await page.goto('/day-trips');
    await expectTourList(page);

    const rows = tourRows(page);
    for (const row of await rows.all()) {
      await expect(row.locator('.rows__title')).toHaveText(/\S/);
      await expect(row.getByText(TOUR_SUMMARY)).toBeVisible();
      await expect(row.getByRole('list', { name: 'Giá theo xe' }).getByRole('listitem')).toHaveText(
        [/^4 chỗ/, /^7 chỗ/],
      );
      await expect(row.getByText(/^(Hiện|Ẩn)$/)).toBeVisible();
    }
    // The hidden tour is in the list too, with its languages.
    const hidden = rows.filter({ hasText: HIDDEN_TOUR });
    await expect(hidden.getByText('Ẩn', { exact: true })).toBeVisible();
    await expect(hidden.getByRole('list', { name: /^Đã đăng ở / })).toBeVisible();
    // Up is off on the first row, Down on the last.
    await expect(rows.first().getByRole('button', { name: /lên$/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await expect(rows.last().getByRole('button', { name: /xuống$/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    // Nothing is wider than the screen.
    expect(
      await page.evaluate<boolean>(
        'document.documentElement.scrollWidth <= document.documentElement.clientWidth',
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  });

  for (const mode of ['light', 'dark'] as const) {
    test(`AC14 axe finds no violation on the Day trips page, ${mode}, at ${viewport.width} px`, async ({
      page,
      baseURL,
    }) => {
      await page.emulateMedia({ colorScheme: mode });
      await page.setViewportSize(viewport);
      await signIn(page, baseURL);
      await page.goto('/day-trips');
      await expectTourList(page);
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode);

      expect((await scanWcag(page)).violations).toEqual([]);

      // Again with a tour moved, so "Lưu thứ tự" is there and Up is on for the first tour.
      await tourRows(page)
        .first()
        .getByRole('button', { name: /xuống$/ })
        .click();
      await expect(page.getByRole('button', { name: 'Lưu thứ tự' })).toBeVisible();
      expect((await scanWcag(page)).violations).toEqual([]);
    });
  }
}

test('AC14 stacks each tour as a block on a phone of 390 px: the name, the city, the prices, then Up and Down', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  await signIn(page, baseURL);
  await page.goto('/day-trips');
  await expectTourList(page);

  const first = tourRows(page).first();
  const title = await first.locator('.rows__title').boundingBox();
  const summary = await first.getByText(TOUR_SUMMARY).boundingBox();
  const prices = await first.getByRole('list', { name: 'Giá theo xe' }).boundingBox();
  const moves = await first.getByRole('button', { name: /xuống$/ }).boundingBox();

  expect(title && summary && summary.y >= title.y + title.height).toBe(true);
  expect(summary && prices && prices.y >= summary.y + summary.height).toBe(true);
  expect(prices && moves && moves.y >= prices.y + prices.height).toBe(true);
});
