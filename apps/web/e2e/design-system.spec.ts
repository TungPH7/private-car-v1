import { expect, test } from '@playwright/test';

// The design system of the web in a real browser (PCAR-9): jsdom computes no styles and loads no fonts, so only here
// can a test see the font the text is drawn with and what the page preloads (NFR4 of PCAR-8).
test.describe('design system of the web', () => {
  test('draws the text of /en in Zalando Sans, with no Inter left', async ({ page }) => {
    await page.goto('/en');

    const fontFamily = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(fontFamily).toMatch(/Zalando/);
    expect(fontFamily).not.toMatch(/Inter/);

    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((face) => face.status === 'loaded')
        .map((face) => face.family);
    });
    expect(loaded.some((family) => /Zalando/.test(family))).toBe(true);
  });

  test('preloads one font file only, the latin file of Zalando Sans', async ({ page }) => {
    await page.goto('/en');

    const preloads = page.locator('link[rel="preload"][as="font"]');
    await expect(preloads).toHaveCount(1);
    await expect(preloads).toHaveAttribute('type', 'font/woff2');
  });

  test('paints the page with the tokens of the design system in both modes', async ({ page }) => {
    await page.goto('/en');
    const colours = () =>
      page.evaluate(() => {
        const body = getComputedStyle(document.body);
        return { background: body.backgroundColor, text: body.color };
      });

    // Playwright emulates prefers-color-scheme: light, and "Same as device" is the default.
    expect(await colours()).toEqual({ background: 'rgb(244, 248, 252)', text: 'rgb(14, 26, 43)' });

    await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    expect(await colours()).toEqual({ background: 'rgb(11, 18, 32)', text: 'rgb(238, 243, 250)' });
  });
});
