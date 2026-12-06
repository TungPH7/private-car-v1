import { expect, type Page, test } from '@playwright/test';

import { adminAccount } from './admin-account';

/** The labels of the sign-in page (ADM-AUTH01) in either language of the admin. */
export const SIGN_IN_LABELS = {
  email: /^Email$/,
  password: /^(Mật khẩu|Password)$/,
  submit: /^(Đăng nhập|Sign in)$/,
} as const;

/**
 * Signs in through the sign-in page as the admin account of where the admin under test runs (support/admin-account.ts),
 * and waits for the Holiday theme page. Skips the test when there is no such account.
 */
export async function signIn(page: Page, baseURL: string | undefined): Promise<void> {
  const account = adminAccount(baseURL);
  test.skip(!account.ok, account.ok ? '' : account.reason); // reason: only the admin of where it runs can sign in
  if (!account.ok) return;

  await page.goto('/login');
  await page.getByLabel(SIGN_IN_LABELS.email).fill(account.credentials.email);
  await page.getByLabel(SIGN_IN_LABELS.password).fill(account.credentials.password);
  await page.getByRole('button', { name: SIGN_IN_LABELS.submit }).click();
  await expect(page).toHaveURL(/\/settings\/holiday-theme$/);
}
