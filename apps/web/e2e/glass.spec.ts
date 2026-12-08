import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { collectErrors, type Engine, ENGINES, newEngineContext } from './support/engines';
import { test } from './support/fixtures';

// The Liquid Glass of the web (Story PCAR-42 of PCAR-8): the header USR-HOME01.1 (ld-glass), the language list
// USR-HOME01.5 and the mobile menu USR-HOME01.7 (ld-glass-thick). On Chromium, Firefox and WebKit the glass blurs what
// is behind it and has a lit rim, with no bent background, and its text keeps its contrast (AC28); on a device that asks
// for less transparency or less motion, or a weak one, every glass surface turns into the solid surface colour of the
// theme, with no shift of the layout (AC29, NFR8). Only a real browser composites the backdrop, so these tests read the
// computed styles and the pixels the engine painted.

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
const MODES = ['light', 'dark'] as const;
type Mode = (typeof MODES)[number];

/** --surface of tokens.css in each mode: the solid surface of the glass (AC29). */
const SURFACE: Record<Mode, string> = { light: 'rgb(255, 255, 255)', dark: 'rgb(18, 28, 46)' };

/** WCAG 2.1 AA: 4.5:1 for text, 3:1 for large text, from 24px, or from 18.66px (14pt) when bold. */
const TEXT_CONTRAST = 4.5;
const LARGE_TEXT_CONTRAST = 3;

/** The class the inline script of solid-surface.ts puts on <html>. */
const SOLID_CLASS = 'ld-solid';

/** The choice of the theme switch, in localStorage under `theme` (THEME_STORAGE_KEY), before the page loads. */
async function chooseMode(context: BrowserContext, mode: Mode) {
  await context.addInitScript((choice) => {
    window.localStorage.setItem('theme', choice);
  }, mode);
}

/** Opens a page and waits for hydration: the theme switch of the footer presses the choice saved. */
async function openPage(page: Page, path = '/en', timeout = 60_000) {
  await page.goto(path);
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout,
  });
}

/** The language list of the header, open (USR-HOME01.5); the button is there from 900px. */
async function openLanguageList(page: Page): Promise<Locator> {
  await page.getByRole('banner').getByRole('button', { name: 'Language: English' }).click();
  const list = page.getByRole('banner').locator('.ld-menu.ld-glass-thick');
  await expect(list).toBeVisible();
  return list;
}

/** The mobile menu, open (USR-HOME01.7); the button is there under 900px. */
async function openMobileMenu(page: Page): Promise<Locator> {
  await page.getByRole('banner').getByRole('button', { name: 'Open menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu).toBeVisible();
  return menu;
}

/** What the engine computes for the surface of a glass element. */
type Surface = {
  backdropFilter: string;
  filter: string;
  backgroundColor: string;
  backgroundImage: string;
  /** Width and colour of the top, right, bottom and left sides of the border. */
  borderWidths: string[];
  borderColors: string[];
  boxShadow: string;
  rect: { x: number; y: number; width: number; height: number };
};

function surfaceOf(locator: Locator): Promise<Surface> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    // WebKit before Safari 18 knew only the prefixed property.
    const prefixed = style.getPropertyValue('-webkit-backdrop-filter');
    const { x, y, width, height } = element.getBoundingClientRect();
    const SIDES = ['top', 'right', 'bottom', 'left'];
    return {
      backdropFilter: style.backdropFilter || prefixed || 'none',
      filter: style.filter,
      backgroundColor: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      borderWidths: SIDES.map((side) => style.getPropertyValue(`border-${side}-width`)),
      borderColors: SIDES.map((side) => style.getPropertyValue(`border-${side}-color`)),
      boxShadow: style.boxShadow,
      rect: { x, y, width, height },
    };
  });
}

/** The alpha of a computed `rgb()` or `rgba()` colour, 0 for `transparent`. */
function alphaOf(color: string): number {
  if (color === 'transparent') return 0;
  const parts = color.match(/\d+(\.\d+)?/g) ?? [];
  return parts.length === 4 ? Number(parts[3]) : 1;
}

/**
 * The lit rim of the glass: 1px on each of the four sides, of one colour that is not transparent, and no inset line of
 * light inside it, which made the top and the bottom look thicker than the sides (choice of the human on 2026-12-08).
 */
function expectEvenRim(surface: Surface, label: string) {
  expect(surface.borderWidths, `${label}: 1px rim on the four sides`).toEqual([
    '1px',
    '1px',
    '1px',
    '1px',
  ]);
  expect(
    new Set(surface.borderColors).size,
    `${label}: one colour of rim (${surface.borderColors.join(' / ')})`,
  ).toBe(1);
  expect(
    alphaOf(surface.borderColors[0] ?? 'transparent'),
    `${label}: rim not transparent`,
  ).toBeGreaterThan(0);
  expect(surface.boxShadow, `${label}: no inset line`).not.toContain('inset');
}

/** AC28: blur of what is behind, a lit rim, and no bent background (no SVG displacement filter, no filter at all). */
async function expectGlass(locator: Locator, label: string) {
  const surface = await surfaceOf(locator);
  expect(surface.backdropFilter, `${label}: blur`).toMatch(/blur\(\d+px\)/);
  expect(surface.backdropFilter, `${label}: no bent background`).not.toContain('url(');
  expect(surface.filter, `${label}: no filter`).toBe('none');
  expectEvenRim(surface, label);
}

/** AC29: the solid surface colour of the theme, with no blur; the rim and the shadow stay. */
async function expectSolid(locator: Locator, mode: Mode, label: string) {
  const surface = await surfaceOf(locator);
  expect(surface.backdropFilter, `${label}: no blur`).toBe('none');
  expect(surface.backgroundColor, `${label}: surface of ${mode}`).toBe(SURFACE[mode]);
  expect(surface.backgroundImage, `${label}: no sheen`).toBe('none');
  expectEvenRim(surface, label);
}

/** A text of the glass: its colour, whether WCAG counts it as large, and its box inside the glass. */
type GlassText = {
  text: string;
  color: string;
  large: boolean;
  box: { x: number; y: number; width: number; height: number };
};

/**
 * The wordmark of the brand: a logotype, which WCAG 2.1 SC 1.4.3 leaves out of the contrast it asks of text, so AC28
 * does not measure it (decision of the human on PCAR-42).
 */
const LOGOTYPE = '.ld-wordmark';

/**
 * The texts that sit on the glass itself: every element with text of its own whose ancestors up to the glass have no
 * background, so a text on a button of its own colour, such as "Chat with us" on blue, is not one of them, and that is
 * not part of the logotype.
 */
function textsOn(glass: Locator): Promise<GlassText[]> {
  return glass.evaluate((root, logotype) => {
    const hasBackground = (element: Element) => {
      const style = getComputedStyle(element);
      return (
        style.backgroundImage !== 'none' ||
        !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor)
      );
    };
    const origin = root.getBoundingClientRect();
    const texts: GlassText[] = [];
    for (const element of root.querySelectorAll('*')) {
      const own = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent?.trim() ?? '')
        .join('');
      if (!own || !(element as HTMLElement).checkVisibility?.()) continue;
      if (element.closest(logotype)) continue;
      let onGlass = true;
      for (
        let current: Element | null = element;
        current && current !== root;
        current = current.parentElement
      ) {
        if (hasBackground(current)) onGlass = false;
      }
      if (!onGlass) continue;
      const style = getComputedStyle(element);
      const size = Number.parseFloat(style.fontSize);
      const weight = Number.parseInt(style.fontWeight, 10);
      const { x, y, width, height } = element.getBoundingClientRect();
      texts.push({
        text: own,
        color: style.color,
        large: size >= 24 || (size >= 18.66 && weight >= 700),
        box: { x: x - origin.x, y: y - origin.y, width, height },
      });
    }
    return texts;
  }, LOGOTYPE);
}

/**
 * For each box, the darkest and the lightest relative luminance the engine painted on the glass under it, with every
 * child of the glass hidden, so only the glass over the page behind it is left: the background the text stands on, as
 * WCAG measures a text on a background that is not one colour. The pixels come from a screenshot of the glass.
 */
async function backdropUnder(
  page: Page,
  glass: Locator,
  boxes: GlassText['box'][],
): Promise<{ min: number; max: number }[]> {
  await glass.evaluate((element) => element.setAttribute('data-e2e-glass', ''));
  const style = await page.addStyleTag({
    content: '[data-e2e-glass] * { visibility: hidden !important; }',
  });
  const png = await glass.screenshot({ animations: 'disabled' });
  await style.evaluate((element) => (element as Element).remove());
  await glass.evaluate((element) => element.removeAttribute('data-e2e-glass'));

  return glass.evaluate(
    async (element, { base64, rects }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no 2d context');
      context.drawImage(bitmap, 0, 0);
      const scale = bitmap.width / element.getBoundingClientRect().width;
      const channel = (value: number) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return rects.map(({ x, y, width, height }) => {
        // Inside the 1px rim of the glass.
        const left = Math.max(Math.floor(x * scale), 2);
        const top = Math.max(Math.floor(y * scale), 2);
        const right = Math.min(Math.ceil((x + width) * scale), bitmap.width - 2);
        const bottom = Math.min(Math.ceil((y + height) * scale), bitmap.height - 2);
        const { data } = context.getImageData(left, top, right - left, bottom - top);
        let min = 1;
        let max = 0;
        for (let i = 0; i < data.length; i += 4) {
          const l =
            0.2126 * channel(data[i] ?? 0) +
            0.7152 * channel(data[i + 1] ?? 0) +
            0.0722 * channel(data[i + 2] ?? 0);
          min = Math.min(min, l);
          max = Math.max(max, l);
        }
        return { min, max };
      });
    },
    { base64: png.toString('base64'), rects: boxes },
  );
}

/** The relative luminance of a computed `rgb()` colour. */
function luminanceOf(color: string): number {
  const [red = 0, green = 0, blue = 0] = (color.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** AC28: every text of the glass against the darkest and the lightest pixel of the glass under it. */
async function expectReadable(page: Page, glass: Locator, label: string) {
  const texts = await textsOn(glass);
  expect(texts.length, `${label}: texts on the glass`).toBeGreaterThan(0);
  const backdrops = await backdropUnder(
    page,
    glass,
    texts.map(({ box }) => box),
  );
  texts.forEach(({ text, color, large }, index) => {
    const needed = large ? LARGE_TEXT_CONTRAST : TEXT_CONTRAST;
    const { min = 1, max = 0 } = backdrops[index] ?? {};
    const textLuminance = luminanceOf(color);
    const worst = Math.min(ratio(textLuminance, min), ratio(textLuminance, max));
    expect
      .soft(worst, `${label}: "${text}" (${color}) at ${worst.toFixed(2)}:1`)
      .toBeGreaterThanOrEqual(needed);
  });
}

for (const engine of Object.keys(ENGINES) as Engine[]) {
  test.describe(`AC28 ${engine}`, () => {
    test.describe.configure({ timeout: 180_000 });

    test(`AC28 ${engine} the header, the language list and the mobile menu blur the page behind, have a lit rim and readable text`, async ({}, testInfo) => {
      const browser = await ENGINES[engine].launch();
      try {
        const { baseURL, httpCredentials } = testInfo.project.use;
        for (const mode of MODES) {
          for (const viewport of [DESKTOP, MOBILE]) {
            const label = `${engine} ${mode} ${viewport.width}px`;
            const context = await newEngineContext(browser, {
              viewport,
              ...(baseURL ? { baseURL } : {}),
              ...(httpCredentials ? { httpCredentials } : {}),
            });
            await chooseMode(context, mode);
            const page = await context.newPage();
            const errors = collectErrors(page);
            await openPage(page);

            await expect(page.locator('html')).not.toHaveClass(new RegExp(`\\b${SOLID_CLASS}\\b`));
            const header = page.getByRole('banner');
            await expectGlass(header, `${label} header`);
            await expectReadable(page, header, `${label} header`);

            const panel =
              viewport.width >= 900 ? await openLanguageList(page) : await openMobileMenu(page);
            const panelLabel = `${label} ${viewport.width >= 900 ? 'language list' : 'mobile menu'}`;
            await expectGlass(panel, panelLabel);
            await expectReadable(page, panel, panelLabel);

            expect(errors, label).toEqual([]);
            await context.close();
          }
        }
      } finally {
        await browser.close();
      }
    });
  });
}

test.describe('AC29 solid surface', () => {
  test.describe.configure({ timeout: 120_000 });

  /**
   * Records whether <html> has ld-solid at the moment the header, the first content of the page, enters the DOM, before
   * the browser can paint it: a class set later, such as from a React effect, would show the glass for a frame.
   */
  async function watchFirstContent(page: Page) {
    await page.addInitScript((className) => {
      const record = window as unknown as { __solidAtFirstContent?: boolean };
      const observer = new MutationObserver(() => {
        if (document.querySelector('header')) {
          record.__solidAtFirstContent = document.documentElement.classList.contains(className);
          observer.disconnect();
        }
      });
      observer.observe(document, { childList: true, subtree: true });
    }, SOLID_CLASS);
  }

  const solidAtFirstContent = (page: Page) =>
    page.evaluate(
      () => (window as unknown as { __solidAtFirstContent?: boolean }).__solidAtFirstContent,
    );

  /** The box of the header with the glass, to compare with the solid one: the solid surface moves nothing (CLS 0). */
  async function glassHeaderBox(page: Page, path = '/en') {
    await openPage(page, path);
    return (await surfaceOf(page.getByRole('banner'))).rect;
  }

  for (const mode of MODES) {
    test(`AC29 on a device that asks for less transparency, every glass surface is the solid surface of ${mode} from the first frame`, async ({
      page,
    }) => {
      await page.setViewportSize(DESKTOP);
      await page.addInitScript((choice) => window.localStorage.setItem('theme', choice), mode);
      const glassBox = await glassHeaderBox(page);

      // Playwright has no option for prefers-reduced-transparency; Chromium emulates it through the DevTools protocol.
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
      });
      await watchFirstContent(page);
      await openPage(page);

      expect(await solidAtFirstContent(page)).toBe(true);
      const header = page.getByRole('banner');
      await expectSolid(header, mode, 'header');
      expect((await surfaceOf(header)).rect).toEqual(glassBox);
      await expectSolid(await openLanguageList(page), mode, 'language list');
    });
  }

  test('AC29 on a device that asks for less motion, the header and the mobile menu are solid', async ({
    page,
  }) => {
    await page.setViewportSize(MOBILE);
    await page.addInitScript(() => window.localStorage.setItem('theme', 'light'));
    const glassBox = await glassHeaderBox(page);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await watchFirstContent(page);
    await openPage(page);

    expect(await solidAtFirstContent(page)).toBe(true);
    const header = page.getByRole('banner');
    await expectSolid(header, 'light', 'header');
    expect((await surfaceOf(header)).rect).toEqual(glassBox);
    await expectSolid(await openMobileMenu(page), 'light', 'mobile menu');
  });

  test('AC29 the solid surface follows the setting when the visitor changes it while the page is open', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.addInitScript(() => window.localStorage.setItem('theme', 'dark'));
    await openPage(page);
    const header = page.getByRole('banner');
    await expectGlass(header, 'before');

    await page.emulateMedia({ reducedMotion: 'reduce' });

    await expectSolid(header, 'dark', 'after');
  });

  test('AC29 on the 404 page, which the browser renders from an error document, the language list is solid too', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.addInitScript(() => window.localStorage.setItem('theme', 'light'));
    // A weak device only: the CSS media query cannot see it, so the class of the script is what makes the glass solid.
    await page.addInitScript(() =>
      Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 2 }),
    );

    await openPage(page, '/en/khong-co');

    await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${SOLID_CLASS}\\b`));
    await expectSolid(await openLanguageList(page), 'light', 'language list');
  });

  test('NFR8 a weak device, with 2 GB of memory, gets the solid surface from the first frame', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.addInitScript(() => window.localStorage.setItem('theme', 'light'));
    await page.addInitScript(() =>
      Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 2 }),
    );
    await watchFirstContent(page);

    await openPage(page);

    expect(await solidAtFirstContent(page)).toBe(true);
    await expectSolid(page.getByRole('banner'), 'light', 'header');
  });
});
