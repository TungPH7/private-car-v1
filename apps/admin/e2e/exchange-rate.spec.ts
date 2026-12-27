import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// Epic PCAR-52. The Exchange rate page of the admin (Story PCAR-78, ADM-SET02 of docs/specs/PCAR-52/design.md): the item
// "Tỷ giá" under "Theme dịp lễ" in the Settings group of the sidebar (AC38), on a desktop and on a phone, and what the
// page says when the api refuses a save (AC44). These tests never save a rate on the api: the saves through the admin and
// the web are e2e/exchange-rate.spec.ts. The admin speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const SAVE_PATH = '**/api/v1/admin/exchange-rate';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

function rateField(page: Page) {
  return page.getByRole('textbox', { name: '1 USD = đồng' });
}

/** Collects the errors of the console from now on. */
function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

/** Answers a save of the rate with `status`, so the rate of the api stays; the page still reads it from the api. */
async function refuseSave(page: Page, status: number, code: string): Promise<void> {
  await page.route(SAVE_PATH, (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({
          status,
          contentType: 'application/problem+json',
          json: { status, code },
        })
      : route.fallback(),
  );
}

test('AC38 adds "Tỷ giá" under "Theme dịp lễ" in the Settings group of the sidebar, at 1440 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = consoleErrors(page);
  await signIn(page, baseURL);

  const navigation = page
    .getByRole('complementary', { name: 'Điều hướng quản trị' })
    .getByRole('navigation');
  await expect(navigation.getByRole('group', { name: 'Cài đặt' }).getByRole('link')).toHaveText([
    'Theme dịp lễ',
    'Tỷ giá',
    'Thương hiệu',
    'Kênh liên hệ',
  ]);

  await navigation.getByRole('link', { name: 'Tỷ giá' }).click();

  await expect(page).toHaveURL(/\/settings\/exchange-rate$/);
  await expect(navigation.getByRole('link', { name: 'Tỷ giá' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tỷ giá');
  await expect(page.getByRole('region', { name: 'Tỷ giá USD' })).toBeVisible();
  await expect(rateField(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lưu', exact: true })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect((await scanWcag(page)).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('AC38 shows "Tỷ giá" in the Settings group of the drawer on a phone of 390 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  const errors = consoleErrors(page);
  await signIn(page, baseURL);
  await page.getByRole('button', { name: 'Mở menu' }).click();
  const drawer = page.getByRole('dialog', { name: 'Điều hướng quản trị' });

  await expect(drawer.getByRole('group', { name: 'Cài đặt' }).getByRole('link')).toHaveText([
    'Theme dịp lễ',
    'Tỷ giá',
    'Thương hiệu',
    'Kênh liên hệ',
  ]);
  await drawer.getByRole('link', { name: 'Tỷ giá' }).click();

  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/settings\/exchange-rate$/);
  await expect(page.getByRole('banner').getByText('Tỷ giá')).toBeVisible();
  await expect(rateField(page)).toBeVisible();
  expect(
    await page.evaluate(
      'document.documentElement.scrollWidth <= document.documentElement.clientWidth',
    ),
  ).toBe(true);
  expect((await scanWcag(page)).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('AC44 sends the admin to sign in when the api answers 401 to a save, and the rate stays', async ({
  page,
  baseURL,
}) => {
  await refuseSave(page, 401, 'UNAUTHENTICATED');
  await signIn(page, baseURL);
  await page.goto('/settings/exchange-rate');
  const inUse = await rateField(page).inputValue();

  await rateField(page).fill(inUse === '25.000' ? '24.000' : '25.000');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();

  await expect(page).toHaveURL(/\/login$/);
});

test('AC44 says the account may not change the rate when the api answers 403, and the rate stays', async ({
  page,
  baseURL,
}) => {
  await refuseSave(page, 403, 'ACCESS_DENIED');
  await signIn(page, baseURL);
  await page.goto('/settings/exchange-rate');
  const inUse = await rateField(page).inputValue();

  await rateField(page).fill(inUse === '25.000' ? '24.000' : '25.000');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();

  await expect(page.getByRole('alert')).toHaveText('Tài khoản này không có quyền đổi tỷ giá.');
  await expect(page.getByRole('banner').getByRole('status')).toBeEmpty();
  await page.reload();
  await expect(rateField(page)).toHaveValue(inUse);
});
