import { expect } from '@playwright/test';

import { test } from './support/fixtures';

// Smoke E2E (KHÔNG cần backend) — chứng minh điều unit/integration KHÔNG với tới: app BOOT thật trong
// Chromium, render Ở SERVER (RSC/PPR), điều hướng, và đổi ngôn ngữ runtime. Các flow này thuần
// shell/client (home/i18n) nên ổn định mà không cần mock API.
test.describe('smoke: server render, i18n', () => {
  test('trang chủ render ở SERVER + redirect locale', async ({ page }) => {
    // `/` → the proxy answers 308 to `/en`, never guessing the language (AC14, PCAR-16).
    await page.goto('/');
    await expect(page).toHaveURL(/\/en$/);

    // ⭐ Bằng chứng SERVER-render (không phải client-only): tiêu đề nằm trong HTML tài liệu ĐẦU TIÊN
    // (static shell PPR do server phát), TRƯỚC hydrate. jsdom/RTL (unit) không kiểm được điều này.
    const response = await page.goto('/en');
    expect(response?.status()).toBe(200);
    const html = (await response?.text()) ?? '';
    expect(html).toContain('Central Vietnam');

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Private car with driver across Central Vietnam',
      }),
    ).toBeVisible();
  });

  test('đổi ngôn ngữ runtime en → vi (full-reload, folder 22)', async ({ page }) => {
    await page.goto('/en');
    // The language switcher (USR-HOME01.5) opens a list of links; a row loads the page in its language in full, on
    // purpose, against a white flash of the theme (folder 22), so Playwright sees a plain navigation.
    await page.getByRole('button', { name: 'Language: English' }).click();
    await page.getByRole('link', { name: /Tiếng Việt/ }).click();
    await expect(page).toHaveURL(/\/vi$/);
    // The strings of the NEW language, rendered by the server after the switch: the H1 of the hero in Vietnamese.
    await expect(
      page.getByRole('heading', { level: 1, name: 'Thuê xe riêng có tài xế khắp miền Trung' }),
    ).toBeVisible();
  });
});
