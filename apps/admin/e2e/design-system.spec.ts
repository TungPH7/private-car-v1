import { expect, test } from '@playwright/test';

// The design system of the admin in a real browser (PCAR-10): Zalando Sans comes from the admin's own host, never from
// Google, and the theme attributes of ADR-0003 sit on <html> for tokens.css.

const GOOGLE_FONT_HOSTS = /fonts\.(googleapis|gstatic)\.com/;

test.describe('the design system of the admin', () => {
  test('loads Zalando Sans from its own host and asks Google for nothing', async ({
    page,
    baseURL,
  }) => {
    const origin = new URL(baseURL ?? '').origin;
    const fontRequests: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'font' || GOOGLE_FONT_HOSTS.test(request.url()))
        fontRequests.push(request.url());
    });

    await page.goto('/');
    // Expressions, not functions: the e2e/ TypeScript project has no DOM types.
    await page.evaluate<boolean>('document.fonts.ready.then(() => true)');

    const loaded = await page.evaluate<string[]>(
      "[...document.fonts].filter((face) => face.status === 'loaded').map((face) => face.family)",
    );
    expect(loaded).toContain('Zalando Sans');
    expect(fontRequests.length).toBeGreaterThan(0);
    for (const url of fontRequests) {
      expect(new URL(url).origin, url).toBe(origin);
      expect(url).toMatch(/zalando-sans-[\w-]+\.woff2$/);
    }
  });

  test('sets data-mode from the colour scheme of the device and data-holiday to the default theme', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');

    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-mode', 'dark');
    await expect(html).toHaveAttribute('data-holiday', 'default');

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).toHaveAttribute('data-mode', 'light');
  });
});
