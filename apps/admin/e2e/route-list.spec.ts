import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// The Routes page of the admin (Story PCAR-88, ADM-ROUT01 of docs/specs/PCAR-52/design.md): the item "Tuyến xe" that
// leads the Content group of the sidebar (AC38), and the list of every route with its prices, Visible or Hidden and its
// published languages (AC39), on a desktop and on a phone. These tests only read: the order is saved by the test through
// the admin and the web, e2e/route-order.spec.ts. The admin speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
/** The hidden route of the seed of Development (R__seed_dev_routes.sql of the api). */
const HIDDEN_ROUTE = 'Huế → Đà Nẵng';
/** "120 km · 3 giờ" under the name of a route (ADM-ROUT01.8): kilometres, then hours and minutes in Vietnamese. */
const ROUTE_LENGTH = /^[\d.]+ km · (\d+ giờ( \d+ phút)?|\d+ phút)$/;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

/** The rows of the route list, each a direct item of the list named by the H2 of its card. */
function routeRows(page: Page) {
  return page.getByRole('list', { name: 'Danh sách tuyến' }).locator(':scope > li');
}

async function openRoutes(page: Page, baseURL: string | undefined): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await signIn(page, baseURL);
  await page.goto('/routes');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tuyến xe');
  await expect(routeRows(page).first()).toBeVisible();
  return errors;
}

test('AC38 leads the Content group of the sidebar with "Tuyến xe", above the Settings group, at 1440 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);

  const navigation = page
    .getByRole('complementary', { name: 'Điều hướng quản trị' })
    .getByRole('navigation');
  await expect(navigation.getByRole('group')).toHaveText([/^Nội dung/, /^Cài đặt/]);
  // Places (PCAR-81) right under Routes, then Day trips (PCAR-121).
  await expect(navigation.getByRole('group', { name: 'Nội dung' }).getByRole('link')).toHaveText([
    'Tuyến xe',
    'Địa điểm',
    'Tour trong ngày',
    'Thuê theo giờ',
    'Đội xe',
    'Trang thông tin',
  ]);

  await navigation.getByRole('link', { name: 'Tuyến xe' }).click();

  await expect(page).toHaveURL(/\/routes$/);
  await expect(navigation.getByRole('link', { name: 'Tuyến xe' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('AC38 shows "Tuyến xe" first in the Content group of the drawer on a phone of 390 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  await signIn(page, baseURL);
  await page.getByRole('button', { name: 'Mở menu' }).click();
  const drawer = page.getByRole('dialog', { name: 'Điều hướng quản trị' });

  await expect(drawer.getByRole('group')).toHaveText([/^Nội dung/, /^Cài đặt/]);
  await drawer.getByRole('link', { name: 'Tuyến xe' }).click();

  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/routes$/);
  await expect(page.getByRole('banner').getByText('Tuyến xe')).toBeVisible();
});

test('AC39 shows every route on a row with its names, its two prices, Visible or Hidden and its languages, at 1440 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = await openRoutes(page, baseURL);

  const rows = routeRows(page);
  for (const row of await rows.all()) {
    await expect(row.locator('.rows__title')).toHaveText(/^.+ → .+$/);
    // ADM-ROUT01.8: the distance, then the duration, under the name.
    await expect(row.getByText(ROUTE_LENGTH)).toBeVisible();
    await expect(row.getByRole('list', { name: 'Giá theo xe' }).getByRole('listitem')).toHaveText([
      /^4 chỗ/,
      /^7 chỗ/,
    ]);
    await expect(row.getByText(/^(Hiện|Ẩn)$/)).toBeVisible();
  }
  const hidden = rows.filter({ hasText: HIDDEN_ROUTE });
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
  expect((await scanWcag(page)).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('AC39 stacks each route as a block on a phone of 390 px, with nothing wider than the screen', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  const errors = await openRoutes(page, baseURL);

  const first = routeRows(page).first();
  const title = await first.locator('.rows__title').boundingBox();
  const length = await first.getByText(ROUTE_LENGTH).boundingBox();
  const prices = await first.getByRole('list', { name: 'Giá theo xe' }).boundingBox();
  const moves = await first.getByRole('button', { name: /xuống$/ }).boundingBox();
  // The name, its distance and duration under it, then the prices, then Up and Down last.
  expect(title && length && length.y >= title.y + title.height).toBe(true);
  expect(length && prices && prices.y >= length.y + length.height).toBe(true);
  expect(prices && moves && moves.y >= prices.y + prices.height).toBe(true);
  expect(
    await page.evaluate<boolean>(
      'document.documentElement.scrollWidth <= document.documentElement.clientWidth',
    ),
  ).toBe(true);
  expect((await scanWcag(page)).violations).toEqual([]);
  expect(errors).toEqual([]);
});
