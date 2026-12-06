import { expect, type Page, test } from '@playwright/test';

// The light and dark theme of the web (Story PCAR-21 of PCAR-8, USR-HOME01.4 and USR-HOME01.20): the page follows the
// theme of the device from its first frame (AC18), and keeps the choice of the visitor across a reload and other pages
// (AC19), in localStorage and never in a cookie (NFR20). Only a real browser runs the blocking script of next-themes and
// paints the tokens, so these tests read the DOM and the computed colours there.

/** The background of `body` in each mode, from tokens.css (--bg). */
const LIGHT_BACKGROUND = 'rgb(244, 248, 252)';
const DARK_BACKGROUND = 'rgb(11, 18, 32)';

/**
 * Records `data-mode` on `<html>` at the moment the header, the first content of the page, enters the DOM, before the
 * browser can paint it. A page that set the theme only after that, such as from a React effect, would show one frame
 * in the wrong theme: that is the flash AC18 forbids.
 */
async function watchFirstContent(page: Page) {
  await page.addInitScript(() => {
    const record = window as unknown as { __modeAtFirstContent?: string | null };
    const observer = new MutationObserver(() => {
      if (document.querySelector('header')) {
        record.__modeAtFirstContent = document.documentElement.getAttribute('data-mode');
        observer.disconnect();
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  });
}

/** The mode recorded by watchFirstContent; undefined until the header of the new page is in the DOM. */
const modeAtFirstContent = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __modeAtFirstContent?: string | null }).__modeAtFirstContent,
  );

const bodyBackground = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

const themeSwitch = (page: Page, name = 'Theme') =>
  page.getByRole('contentinfo').getByRole('group', { name });

/**
 * Waits until React has hydrated the page, so a click reaches its handler: the theme switch presses the stored choice,
 * or Same as device, only from hydration on. A cold dev server can show the HTML of the server for seconds before that.
 */
async function waitForHydration(page: Page) {
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout: 30_000,
  });
}

/** Opens a page and waits until it responds to clicks. */
async function openPage(page: Page, path: string) {
  await page.goto(path);
  await waitForHydration(page);
}

test.describe('AC18 the theme of the device, from the first frame', () => {
  test.describe('on a dark device', () => {
    test.use({ colorScheme: 'dark' });

    test('AC18 shows the dark theme from the first frame when the visitor has chosen nothing', async ({
      page,
    }) => {
      await watchFirstContent(page);
      await page.goto('/en');

      await expect.poll(() => modeAtFirstContent(page)).toBe('dark');
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
      expect(await bodyBackground(page)).toBe(DARK_BACKGROUND);
      await expect(
        themeSwitch(page).getByRole('button', { name: 'Same as device' }),
      ).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
    });
  });

  test.describe('on a light device', () => {
    test.use({ colorScheme: 'light' });

    test('AC18 shows the light theme from the first frame when the visitor has chosen nothing', async ({
      page,
    }) => {
      await watchFirstContent(page);
      await page.goto('/en');

      await expect.poll(() => modeAtFirstContent(page)).toBe('light');
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
      expect(await bodyBackground(page)).toBe(LIGHT_BACKGROUND);
      await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible();
    });
  });
});

test.describe('AC19 the choice of the visitor stays', () => {
  test.describe('on a light device', () => {
    test.use({ colorScheme: 'light' });

    test('AC19 keeps Dark after a reload, on another language and on another page', async ({
      page,
    }) => {
      await openPage(page, '/en');
      await themeSwitch(page).getByRole('button', { name: 'Dark' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await expect(themeSwitch(page).getByRole('button', { name: 'Dark' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );

      await watchFirstContent(page);
      await page.reload();
      await expect.poll(() => modeAtFirstContent(page)).toBe('dark');
      expect(await bodyBackground(page)).toBe(DARK_BACKGROUND);
      await waitForHydration(page);

      // Another language, through the language switcher, which loads the page in full.
      await page.getByRole('button', { name: 'Language: English' }).click();
      await page.getByRole('link', { name: /Tiếng Việt/ }).click();
      await expect(page).toHaveURL(/\/vi$/);
      await expect.poll(() => modeAtFirstContent(page)).toBe('dark');
      await expect(
        themeSwitch(page, 'Giao diện').getByRole('button', { name: 'Tối' }),
      ).toHaveAttribute('aria-pressed', 'true');

      // Another page: the 404 page keeps the choice. Its first frame is not checked here: Next still answers it with
      // its error shell, which the browser renders with no HTML of the server, until PCAR-24 renders it in the layout.
      await page.goto('/vi/khong-co');
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      expect(await bodyBackground(page)).toBe(DARK_BACKGROUND);
    });

    test('AC19 switches with the header button and keeps the choice', async ({ page }) => {
      await openPage(page, '/en');
      await page.getByRole('banner').getByRole('button', { name: 'Switch to dark mode' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await expect(
        page.getByRole('banner').getByRole('button', { name: 'Switch to light mode' }),
      ).toBeVisible();

      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await expect(themeSwitch(page).getByRole('button', { name: 'Dark' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    test('AC19 keeps the choice in localStorage, with no cookie', async ({ page, context }) => {
      await openPage(page, '/en');
      await themeSwitch(page).getByRole('button', { name: 'Dark' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');

      expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');
      expect(await context.cookies()).toEqual([]);
    });
  });

  test.describe('on a dark device', () => {
    test.use({ colorScheme: 'dark' });

    test('AC19 keeps Light over a dark device after a reload', async ({ page }) => {
      await openPage(page, '/en');
      await themeSwitch(page).getByRole('button', { name: 'Light' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');

      await watchFirstContent(page);
      await page.reload();
      await expect.poll(() => modeAtFirstContent(page)).toBe('light');
      expect(await bodyBackground(page)).toBe(LIGHT_BACKGROUND);
      await expect(themeSwitch(page).getByRole('button', { name: 'Light' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    test('AC19 goes back to the theme of the device with Same as device, and keeps it', async ({
      page,
    }) => {
      await openPage(page, '/en');
      await themeSwitch(page).getByRole('button', { name: 'Light' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');

      await themeSwitch(page).getByRole('button', { name: 'Same as device' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');

      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await expect(
        themeSwitch(page).getByRole('button', { name: 'Same as device' }),
      ).toHaveAttribute('aria-pressed', 'true');
    });
  });
});
