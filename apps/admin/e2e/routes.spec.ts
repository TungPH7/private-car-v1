import { expect, test } from '@playwright/test';

import { adminAccount } from './support/admin-account';

// The routes of the admin once the sample pages of the template are gone (PCAR-14): `/` opens the
// Holiday theme page (ADM-SET01), the old paths of the sample pages land on the Not found page, and
// sign-in goes to the API under /api/v1/ (docs/adr/0006-api-version-in-url.md).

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
  await page.getByLabel('Email').fill(account.credentials.email);
  await page.getByLabel('Password').fill(account.credentials.password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/settings\/holiday-theme$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Holiday theme');
  expect(signInPaths).toEqual(['/api/v1/auth/tokens']);

  await page.goto('/');
  await expect(page).toHaveURL(/\/settings\/holiday-theme$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Holiday theme');
});

test('AC8 asks a visitor who is not signed in to sign in before the Holiday theme page', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

for (const path of OLD_PATHS) {
  test(`AC10 shows the Not found page at ${path}, an old path of a sample page`, async ({
    page,
  }) => {
    await page.goto(path);

    await expect(page.getByRole('heading', { name: /Page not found/ })).toBeVisible();
  });
}

test('AC10 leaves no link to a sample page in the navigation', async ({ page }) => {
  await page.goto('/login');

  const links = page
    .getByRole('complementary', { name: 'Admin navigation' })
    .getByRole('navigation')
    .getByRole('link');
  await expect(links).toHaveText(['Holiday theme']);
});
