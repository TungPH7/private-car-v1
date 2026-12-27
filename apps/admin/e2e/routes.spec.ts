import { expect, test } from '@playwright/test';

import { adminAccount } from './support/admin-account';
import { signIn, SIGN_IN_LABELS } from './support/sign-in';

// The routes of the admin once the sample pages of the template are gone (PCAR-14, PCAR-31): `/` opens the Holiday
// theme page (ADM-SET01), sign-in goes to the API under /api/v1/ (docs/adr/0006-api-version-in-url.md), and the old
// paths of the sample pages land on the Not found page of the admin (ADM-ERR01), once signed in. The admin speaks
// Vietnamese by default.

const OLD_PATHS = [
  '/products',
  '/products/0193c1f4-7b9a-7a3c-8d2e-aa1c98dead01',
  '/admin',
  '/admin/products/0193c1f4-7b9a-7a3c-8d2e-aa1c98dead01/edit',
  '/about',
  '/profile',
];

test('AC8 sends / of the admin to the Holiday theme page after sign-in through /api/v1/', async ({
  page,
  baseURL,
}) => {
  const account = adminAccount(baseURL);
  test.skip(!account.ok, account.ok ? '' : account.reason); // reason: only the admin of where it runs can sign in
  if (!account.ok) return;
  const signInPaths: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/auth/tokens'))
      signInPaths.push(new URL(request.url()).pathname);
  });

  await page.goto('/login');
  await page.getByLabel(SIGN_IN_LABELS.email).fill(account.credentials.email);
  await page.getByLabel(SIGN_IN_LABELS.password).fill(account.credentials.password);
  await page.getByRole('button', { name: SIGN_IN_LABELS.submit }).click();

  await expect(page).toHaveURL(/\/settings\/holiday-theme$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Theme dịp lễ');
  expect(signInPaths).toEqual(['/api/v1/auth/tokens']);

  await page.goto('/');
  await expect(page).toHaveURL(/\/settings\/holiday-theme$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Theme dịp lễ');
});

test('AC8 asks a visitor who is not signed in to sign in before the Holiday theme page', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeVisible();
});

test('AC10 shows the Not found page of the admin at every old path of a sample page', async ({
  page,
  baseURL,
}) => {
  await signIn(page, baseURL);

  for (const path of OLD_PATHS) {
    await page.goto(path);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Không tìm thấy trang');
    await expect(page.getByText('Trang này không có trong admin, hoặc đã bị gỡ.')).toBeVisible();
    // In the frame of the admin, with no item of the navigation as the page in view.
    const sidebar = page.getByRole('complementary', { name: 'Điều hướng quản trị' });
    await expect(sidebar).toBeVisible();
    await expect(sidebar.locator('[aria-current="page"]')).toHaveCount(0);
  }
});

test('AC10 asks a visitor who is not signed in to sign in before the Not found page', async ({
  page,
}) => {
  await page.goto('/products');

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đăng nhập');
});

test('AC10 leaves only the pages that exist in the sidebar', async ({ page, baseURL }) => {
  await signIn(page, baseURL);

  const links = page
    .getByRole('complementary', { name: 'Điều hướng quản trị' })
    .getByRole('navigation')
    .getByRole('link');
  // Routes (PCAR-88) is the first page of the Content group, Places (PCAR-81) right under it, then Day trips
  // (PCAR-121) and Hourly car hire (PCAR-130); Exchange rate (PCAR-78) follows Holiday theme in Settings, then Brand
  // (PCAR-164) and Contact channels (PCAR-163).
  await expect(links).toHaveText([
    'Tuyến xe',
    'Địa điểm',
    'Tour trong ngày',
    'Thuê theo giờ',
    'Trang thông tin',
    'Theme dịp lễ',
    'Tỷ giá',
    'Thương hiệu',
    'Kênh liên hệ',
  ]);
});
