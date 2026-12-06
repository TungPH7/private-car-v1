import { expect, type Page, test } from '@playwright/test';

import { adminAccount } from './admin-account';

/**
 * Signs in through the sign-in page as the admin account of where the admin under test runs (support/admin-account.ts),
 * and waits for the Holiday theme page. Skips the test when there is no such account.
 */
export async function signIn(page: Page, baseURL: string | undefined): Promise<void> {
  const account = adminAccount(baseURL);
  test.skip(!account.ok, account.ok ? '' : account.reason); // reason: only the admin of where it runs can sign in
  if (!account.ok) return;

  await page.goto('/login');
  await page.getByLabel('Email').fill(account.credentials.email);
  await page.getByLabel('Password').fill(account.credentials.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/settings\/holiday-theme$/);
}
