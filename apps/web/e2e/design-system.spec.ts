import { expect } from '@playwright/test';

import { test } from './support/fixtures';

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

  test('falls back to Arial sized to the metrics of Zalando Sans when the font is not there yet', async ({
    page,
  }) => {
    await page.goto('/en');

    const fontFamily = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(fontFamily).toMatch(/^"?Zalando Sans"?, "?Zalando Sans Fallback"?,/);

    // Chromium has FontFace.sizeAdjust, which the DOM types of TypeScript do not declare yet.
    type FontFaceWithSizeAdjust = FontFace & { readonly sizeAdjust: string };
    const fallback = await page.evaluate(() =>
      [...document.fonts]
        .filter((face) => face.family.replace(/["']/g, '') === 'Zalando Sans Fallback')
        .map((face) => face as FontFaceWithSizeAdjust)
        .map((face) => ({
          ascent: face.ascentOverride,
          descent: face.descentOverride,
          lineGap: face.lineGapOverride,
          size: face.sizeAdjust,
        })),
    );
    expect(fallback).toEqual([
      { ascent: '91.85%', descent: '23.82%', lineGap: '0%', size: '104.95%' },
    ]);
  });

  test('preloads one font file only, the latin file of Zalando Sans', async ({ page }) => {
    const response = await page.goto('/en');

    // Next sends the preload of next/font in the Link header of the response, and may also put it in the document.
    const header = (await response?.headerValue('link')) ?? '';
    const fromHeader = header
      .split(/,\s*(?=<)/)
      .filter((entry) => /rel=["']?preload/.test(entry) && /as=["']?font/.test(entry))
      .map((entry) => /<([^>]+)>/.exec(entry)?.[1] ?? '');
    const fromDocument = await page
      .locator('link[rel="preload"][as="font"]')
      .evaluateAll((links) =>
        links.map((link) => new URL(link.getAttribute('href') ?? '', location.href).pathname),
      );
    const preloaded = [
      ...new Set([
        ...fromHeader.map((href) => new URL(href, page.url()).pathname),
        ...fromDocument,
      ]),
    ];

    expect(preloaded).toHaveLength(1);
    expect(preloaded[0]).toMatch(/\.woff2$/);

    // The preloaded file is the one the text of the page is drawn with, not a Noto font.
    const used = await page.evaluate(async () => {
      await document.fonts.ready;
      return performance
        .getEntriesByType('resource')
        .map((entry) => new URL(entry.name).pathname)
        .filter((path) => path.endsWith('.woff2'));
    });
    expect(used).toContain(preloaded[0]);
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
