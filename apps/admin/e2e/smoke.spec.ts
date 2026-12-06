import { expect, test } from '@playwright/test';

// Smoke: the app boots on its sign-in page (ADM-AUTH01), which stands without the frame of the admin. This flow hits
// no backend that must answer, so it is stable without API mocking.
test.describe('app smoke', () => {
  test('loads the sign-in page on its own, in Vietnamese', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    await expect(page.getByRole('complementary')).toHaveCount(0);
  });
});
