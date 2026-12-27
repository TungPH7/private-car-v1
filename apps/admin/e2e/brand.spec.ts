import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// The Brand page of the admin (Story PCAR-164, ADM-SET04 of docs/specs/PCAR-152/design.md): the name, the contact email
// and their preview, on a desktop and on a phone. These tests save nothing: a save is tested through the admin and the
// web, in e2e/brand.spec.ts, with the widths of the page. The admin speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
/** The first visit of a page waits for the dev server to build it. */
const FIRST_VISIT_MS = 20_000;
const NAME = 'Tên thương hiệu';
const EMAIL = 'Email liên hệ';
const API_PATH = '**/api/v1/admin/brand';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

function field(page: Page, name: string) {
  return page.getByRole('textbox', { name, exact: true });
}

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

async function openForm(page: Page): Promise<void> {
  await page.goto('/settings/brand');
  await expect(field(page, NAME)).toBeVisible({ timeout: FIRST_VISIT_MS });
}

/** Keeps the errors of the console, and the saves the page sends. */
function watch(page: Page) {
  const errors: string[] = [];
  const saves: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (request) => {
    if (request.method() === 'PUT') saves.push(request.url());
  });
  return { errors, saves };
}

for (const viewport of [DESKTOP, PHONE]) {
  test(`AC26 opens "Thương hiệu" from the Settings group of the sidebar, and the preview follows the name, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const { errors, saves } = watch(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    if (viewport === PHONE) await page.getByRole('button', { name: 'Mở menu' }).click();
    await page
      .getByRole('navigation')
      .getByRole('group', { name: 'Cài đặt' })
      .filter({ visible: true })
      .getByRole('link', { name: 'Thương hiệu' })
      .click();

    await expect(page).toHaveURL(/\/settings\/brand$/, { timeout: FIRST_VISIT_MS });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thương hiệu');
    await expect(field(page, NAME)).not.toHaveValue('');
    const saved = await field(page, NAME).inputValue();
    const preview = page.getByRole('region', { name: 'Xem trước' });
    await expect(preview.getByText(`Xem trước với tên: ${saved}`)).toBeAttached();

    await field(page, NAME).fill('Night Lantern');
    await expect(page.getByText('13 / 60')).toBeVisible();
    await expect(
      preview.getByText('Hue Airport → Hoi An: private car · Night Lantern'),
    ).toBeVisible();
    await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();

    await button(page, 'Hủy thay đổi').click();
    await expect(field(page, NAME)).toHaveValue(saved);
    await expect(button(page, 'Lưu')).toBeFocused();
    expect(errors).toEqual([]);
    expect(saves).toEqual([]);
  });
}

test('AC26 refuses an empty name, one of 61 characters and a wrong email at their fields, and saves nothing', async ({
  page,
  baseURL,
}) => {
  const { saves } = watch(page);
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await openForm(page);
  const saved = await field(page, NAME).inputValue();

  await field(page, NAME).fill('');
  await field(page, EMAIL).fill('hello@lanterndrivers.test?bcc=x');
  await button(page, 'Lưu').click();

  const summary = page.getByRole('alert');
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('Có 2 lỗi, chưa lưu.');
  await expect(summary.getByRole('link')).toHaveText([
    'Tên thương hiệu: Điền tên thương hiệu.',
    'Email liên hệ: Email chưa đúng định dạng.',
  ]);
  await summary.getByRole('link', { name: /^Tên thương hiệu/ }).click();
  await expect(field(page, NAME)).toBeFocused();
  await expect(field(page, NAME)).toHaveAttribute('aria-invalid', 'true');
  await field(page, NAME).fill('a'.repeat(61));
  await expect(summary.getByRole('link').first()).toHaveText(
    'Tên thương hiệu: Tên tối đa 60 ký tự.',
  );
  await page.reload();
  await expect(field(page, NAME)).toHaveValue(saved);
  expect(saves).toEqual([]);
});

test('AC26 asks before it leaves a name that is not saved', async ({ page, baseURL }) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await openForm(page);

  await field(page, NAME).fill('Night Lantern');
  await page.getByRole('navigation').getByRole('link', { name: 'Theme dịp lễ' }).click();
  const question = page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
  await question.getByRole('button', { name: 'Ở lại' }).click();

  await expect(field(page, NAME)).toHaveValue('Night Lantern');
  await expect(page).toHaveURL(/\/settings\/brand$/);
});

test('AC26 says that the brand was saved elsewhere when the api answers 409, and keeps the name typed', async ({
  page,
  baseURL,
}) => {
  await page.route(API_PATH, (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({ status: 409, json: { status: 409, code: 'OPTIMISTIC_LOCK_CONFLICT' } })
      : route.fallback(),
  );
  await signIn(page, baseURL);
  await openForm(page);

  await field(page, NAME).fill('Night Lantern');
  await button(page, 'Lưu').click();

  await expect(page.getByRole('alert')).toHaveText(
    'Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.',
  );
  await expect(field(page, NAME)).toHaveValue('Night Lantern');
});

for (const [theme, mode] of [
  ['default', 'light'],
  ['default', 'dark'],
  ['christmas', 'light'],
  ['christmas', 'dark'],
] as const) {
  test(`AC27 axe finds no violation on the form and its errors, theme ${theme}, ${mode}`, async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    await page.route('**/api/v1/site-settings', async (route) => {
      const response = await route.fetch();
      const settings = (await response.json()) as Record<string, unknown>;
      await route.fulfill({ response, json: { ...settings, holidayTheme: theme } });
    });
    await page.emulateMedia({ colorScheme: mode });
    await page.setViewportSize(DESKTOP);
    await signIn(page, baseURL);
    const violations = async () =>
      (await scanWcag(page)).violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map(({ target }) => target.join(' ')),
      }));

    for (const viewport of [DESKTOP, PHONE]) {
      await test.step(`${viewport.width} px`, async () => {
        await page.setViewportSize(viewport);
        await openForm(page);
        await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
        await expect(page.locator('html')).toHaveAttribute('data-holiday', theme);
        expect(await violations()).toEqual([]);
        await field(page, NAME).fill('a'.repeat(61));
        await field(page, EMAIL).fill('hello@');
        await button(page, 'Lưu').click();
        await expect(page.getByRole('alert')).toBeFocused();
        expect(await violations()).toEqual([]);
        await button(page, 'Hủy thay đổi').click();
      });
    }
  });
}

test('AC30 the api refuses a save with no account of the admin, and the brand stays as it was', async ({
  page,
  baseURL,
}) => {
  await signIn(page, baseURL);
  await openForm(page);
  const saved = await field(page, NAME).inputValue();

  // No Authorization header: the account of the admin is in the memory of its page alone.
  const answer = await page.request.put('/api/v1/admin/brand', {
    data: { brandName: 'Refused', email: null, version: 0 },
  });

  expect(answer.status()).toBe(401);
  await page.reload();
  await expect(field(page, NAME)).toHaveValue(saved);
});

test('AC30 says that the account has no right when the api answers 403, and keeps the name typed', async ({
  page,
  baseURL,
}) => {
  await page.route(API_PATH, (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({ status: 403, json: { status: 403, code: 'ACCESS_DENIED' } })
      : route.fallback(),
  );
  await signIn(page, baseURL);
  await openForm(page);

  await field(page, NAME).fill('Night Lantern');
  await button(page, 'Lưu').click();

  await expect(page.getByRole('alert')).toHaveText('Tài khoản này không có quyền sửa thương hiệu.');
  await expect(field(page, NAME)).toHaveValue('Night Lantern');
  await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();
});
