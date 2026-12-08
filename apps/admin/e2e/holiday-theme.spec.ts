import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// The Holiday theme page of the admin (ADM-SET01.13–.17, Story PCAR-38), signed in on the real api. These tests never
// save a theme on the api: AC26 answers the save from the browser, and AC27 serves the theme to scan, so they can run
// next to the E2E through both apps (e2e/holiday-theme.spec.ts), which does save. The admin speaks Vietnamese here.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const SAVE_PATH = '**/api/v1/site-settings/holiday-theme';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    `if (localStorage.getItem('${LANGUAGE_KEY}') === null) localStorage.setItem('${LANGUAGE_KEY}', 'vi');`,
  );
  await page.setViewportSize(DESKTOP);
});

function themeCard(page: Page, name: RegExp) {
  return page.locator('label').filter({ has: page.getByRole('radio', { name }) });
}

/** The catalog with `code` in use, and the site settings with it, as the api would answer once it is saved. */
async function serveTheme(page: Page, code: 'default' | 'christmas') {
  await page.route('**/api/v1/holiday-themes', (route) =>
    route.fulfill({
      json: [
        { code: 'default', group: 'YEAR_ROUND', position: 1, active: code === 'default' },
        { code: 'christmas', group: 'HOLIDAY', position: 2, active: code === 'christmas' },
      ],
    }),
  );
  await page.route('**/api/v1/site-settings', async (route) => {
    const response = await route.fetch();
    const settings = (await response.json()) as Record<string, unknown>;
    await route.fulfill({ response, json: { ...settings, holidayTheme: code } });
  });
}

test('AC21 shows Default and Christmas with their preview and description, the theme in use ringed and labelled', async ({
  page,
  baseURL,
}) => {
  await signIn(page, baseURL);

  const radios = page.getByRole('radiogroup', { name: 'Theme dịp lễ' }).getByRole('radio');
  await expect(radios).toHaveCount(2);
  const defaultCard = themeCard(page, /Mặc định/);
  const christmasCard = themeCard(page, /Giáng sinh/);
  await expect(defaultCard).toContainText('Quanh năm');
  await expect(defaultCard).toContainText(
    'Web nhấn màu cam đèn lồng; admin có quầng xanh sau lớp kính.',
  );
  await expect(christmasCard).toContainText('Dịp lễ');
  await expect(christmasCard).toContainText(
    'Web nhấn màu đỏ, tuyết rơi trên ảnh hero; admin có quầng đỏ, trắng và xanh lá thông.',
  );
  for (const card of [defaultCard, christmasCard]) {
    const preview = card.locator('.ptile__art');
    await expect(preview).toBeVisible();
    expect((await preview.boundingBox())?.height).toBe(150);
  }

  // Exactly one theme is in use: its card has the 2px accent ring and the "Đang dùng" label, the other neither.
  const inUse = page.locator('label.ptile--current');
  await expect(inUse).toHaveCount(1);
  await expect(inUse.getByText('Đang dùng')).toBeVisible();
  await expect(page.getByText('Đang dùng', { exact: true })).toHaveCount(1);
  await expect(inUse).toHaveCSS('box-shadow', /0px 0px 0px 2px inset/);
  await expect(inUse.getByRole('radio')).toBeChecked();
  await expect(page.getByRole('button', { name: 'Áp dụng' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
});

test('AC26 sends the admin to sign in when the api answers 401, and the theme in use stays', async ({
  page,
  baseURL,
}) => {
  await serveTheme(page, 'default');
  await page.route(SAVE_PATH, (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/problem+json',
      json: { status: 401, code: 'UNAUTHENTICATED' },
    }),
  );
  await signIn(page, baseURL);

  await themeCard(page, /Giáng sinh/).click();
  await page.getByRole('button', { name: 'Áp dụng' }).click();

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('html')).toHaveAttribute('data-holiday', 'default');
});

test('AC26 says the account may not change the theme when the api answers 403, and the theme in use stays', async ({
  page,
  baseURL,
}) => {
  await serveTheme(page, 'default');
  await page.route(SAVE_PATH, (route) =>
    route.fulfill({
      status: 403,
      contentType: 'application/problem+json',
      json: { status: 403, code: 'ACCESS_DENIED' },
    }),
  );
  await signIn(page, baseURL);

  await themeCard(page, /Giáng sinh/).click();
  await page.getByRole('button', { name: 'Áp dụng' }).click();

  await expect(page.getByRole('alert')).toHaveText('Tài khoản này không có quyền đổi theme.');
  await expect(themeCard(page, /Mặc định/)).toHaveClass(/ptile--current/);
  await expect(page.locator('html')).toHaveAttribute('data-holiday', 'default');
  await expect(page.getByRole('banner').getByRole('status')).toBeEmpty();
});

for (const holiday of ['default', 'christmas'] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`AC27 the Holiday theme page has no contrast error in ${holiday} ${colorScheme}`, async ({
      page,
      baseURL,
    }) => {
      await page.emulateMedia({ colorScheme });
      await serveTheme(page, holiday);
      await signIn(page, baseURL);
      await expect(page.locator('html')).toHaveAttribute('data-holiday', holiday);
      await expect(page.locator('html')).toHaveAttribute('data-mode', colorScheme);
      // A theme chosen and not saved yet, so the ticked choice ring and the enabled "Áp dụng" are scanned too.
      const other = holiday === 'default' ? /Giáng sinh/ : /Mặc định/;
      await themeCard(page, other).click();

      const results = await scanWcag(page);

      expect(results.violations.filter((violation) => violation.id === 'color-contrast')).toEqual(
        [],
      );
      expect(results.violations.map((violation) => violation.id)).toEqual([]);
    });
  }
}
