import { expect } from '@playwright/test';

import { scanWcag } from './support/axe';
import { test } from './support/fixtures';

// The rules axe checks, and why, are in support/axe.ts. The four combinations of the light and dark mode with the
// default and the Christmas theme (AC27) run on the stub api of site-settings.spec.ts, which can change the theme.
test.describe('accessibility (axe, WCAG A/AA)', () => {
  test('trang chủ không vi phạm', async ({ page }) => {
    await page.goto('/en');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await scanWcag(page);
    expect(violations).toEqual([]);
  });
});
