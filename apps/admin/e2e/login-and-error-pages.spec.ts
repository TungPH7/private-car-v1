import { expect, test } from '@playwright/test';

import { signIn } from './support/sign-in';

// The sign-in page (ADM-AUTH01) and the error pages of the admin (ADM-ERR01, ADM-ERR02) of docs/specs/PCAR-8/design.md,
// on a desktop and on a phone. The admin speaks Vietnamese unless the owner chose English.

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
/** An address no account of the admin has. */
const UNKNOWN_EMAIL = 'nobody@example.test';

test.describe('the sign-in page (ADM-AUTH01)', () => {
  test('stands alone with the wordmark, the title, the fields and the language', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/login');

    const main = page.getByRole('main');
    await expect(main.getByText('Quản trị nội dung')).toBeVisible();
    await expect(main.getByRole('link')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đăng nhập');
    await expect(page.getByLabel('Email')).toHaveAttribute('autocomplete', 'email');
    await expect(page.getByLabel('Mật khẩu')).toHaveAttribute('autocomplete', 'current-password');
    await expect(page.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('complementary')).toHaveCount(0);
    // A glass card of at most 400px in the middle.
    const card = await page.locator('.auth__card').boundingBox();
    expect(card?.width).toBe(400);
    expect(Math.round((card?.x ?? 0) + (card?.width ?? 0) / 2)).toBe(DESKTOP.width / 2);
  });

  test('asks for the email and the password before it sends anything', async ({ page }) => {
    let sent = false;
    page.on('request', (request) => {
      if (request.url().includes('/auth/tokens')) sent = true;
    });
    await page.goto('/login');

    await page.getByRole('button', { name: 'Đăng nhập' }).click();

    await expect(page.getByText('Nhập email.')).toBeVisible();
    await expect(page.getByText('Nhập mật khẩu.')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeFocused();
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');

    await page.getByLabel('Email').fill('chua-dung');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByText('Email chưa đúng định dạng.')).toBeVisible();
    expect(sent).toBe(false);
  });

  test('says the email or password is wrong when the api refuses them', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel('Email').fill(UNKNOWN_EMAIL);
    await page.getByLabel('Mật khẩu').fill('not-the-password');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();

    await expect(page.getByRole('alert')).toHaveText('Email hoặc mật khẩu không đúng.');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeEnabled();
  });

  test('switches to English at once and keeps it', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('button', { name: 'English' }).click();

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('button', { name: 'English' })).toHaveAttribute('lang', 'en');
    await page.reload();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'English' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('takes the width of a phone less a margin of 14px', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/login');

    const card = await page.locator('.auth__card').boundingBox();
    expect(card?.x).toBe(14);
    expect(card?.width).toBe(PHONE.width - 28);
  });
});

test.describe('the error pages in the frame', () => {
  test('names the Not found page on the top bar of a phone (ADM-ERR01)', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize(PHONE);
    await signIn(page, baseURL);

    await page.goto('/about');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Không tìm thấy trang');
    await expect(page.getByRole('banner').getByText('Không tìm thấy trang')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mở menu' })).toBeVisible();
  });

  test('leads from the Not found page back to the start page (ADM-ERR01.6)', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize(DESKTOP);
    await signIn(page, baseURL);
    await page.goto('/products');

    await page.getByRole('link', { name: 'Về trang đầu' }).click();

    await expect(page).toHaveURL(/\/settings\/holiday-theme$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Theme dịp lễ');
  });

  test('signs out from the No access page to sign in with another account (ADM-ERR02)', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize(DESKTOP);
    await signIn(page, baseURL);

    await page.goto('/access-denied');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Không có quyền');
    await expect(page.getByText('Tài khoản này không có quyền mở trang này.')).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Điều hướng quản trị' })).toBeVisible();

    await page.getByRole('button', { name: 'Đăng nhập tài khoản khác' }).click();

    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });
});
