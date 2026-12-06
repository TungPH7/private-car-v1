import { expect, test } from '@playwright/test';

// Smoke: the app boots in its frame. This flow hits no backend, so it is stable without API mocking. Switching the
// language needs an account now, from the account menu (shell.spec.ts).
test.describe('app smoke', () => {
  test('loads the sign-in page in the frame of the admin', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Admin navigation' })).toBeVisible();
  });
});
