import { expect, test } from '@playwright/test';

// Smoke: the app boots, and language switches at runtime — the real browser
// end-to-end (folder 14 i18n re-render proven in a real DOM). These flows hit
// no backend, so they are stable without API mocking.
test.describe('app smoke', () => {
  test('loads the sign-in page with primary navigation', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
  });

  test('switches language at runtime (en → vi)', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('link', { name: 'Holiday theme' })).toBeVisible();

    await page.getByLabel('Language').selectOption('vi');

    await expect(page.getByRole('link', { name: 'Theme dịp lễ' })).toBeVisible();
  });
});
