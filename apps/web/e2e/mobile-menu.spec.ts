import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

import { chatWithUsOf, type ContactSettings } from './support/contact';
import { test } from './support/fixtures';
import { expectHeaderInsideGlass, LOCALES, NARROWEST, openMenuName } from './support/header-fit';

// The mobile menu of the web (Story PCAR-22 of PCAR-8, USR-HOME01.7): on a phone, "Open menu" opens a modal menu with
// the language list, the theme switch and "Chat with us", and no link to a page not made yet (AC3, AC6): since Epic
// PCAR-52 (Story PCAR-75), its main menu holds "Routes" (AC15 of PCAR-52), and since Epic PCAR-104 "Day trips" (AC3 of
// PCAR-104), both in main-menu.spec.ts; the close button or Escape
// closes it and gives the focus back to "Open menu"; Tab stays in it. On the real <dialog> of Chrome, at 390 px.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = process.env.E2E_API_URL ?? `http://localhost:${3001 + OFFSET}`;
const USER = process.env.E2E_HTTP_USER;
const PASSWORD = process.env.E2E_HTTP_PASSWORD;
// The basic auth of the api host of an environment, sent to that host only.
const API_HEADERS: Record<string, string> =
  process.env.E2E_API_URL && USER && PASSWORD
    ? { authorization: `Basic ${Buffer.from(`${USER}:${PASSWORD}`).toString('base64')}` }
    : {};

/** The items of pages that do not exist yet (AC6). */
const PAGES_NOT_MADE = [
  'Fleet',
  'Reviews',
  'Travel guide',
  'Our drivers',
  'How booking works',
  'FAQ',
  'Cancellation',
  'Privacy',
  'Terms',
];

/** --tap-min of tokens.css: the smallest touch target NFR25 allows on mobile. */
const TAP_MIN = 44;

test.use({ viewport: { width: 390, height: 844 } });

const opener = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Open menu' });
const menu = (page: Page) => page.getByRole('dialog', { name: 'Menu' });

/** Opens /en and waits for hydration: "Open menu" does nothing before React has attached its handler. */
async function openPage(page: Page, path = '/en') {
  await page.goto(path);
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout: 30_000,
  });
}

async function openMenu(page: Page) {
  await opener(page).click();
  await expect(menu(page)).toBeVisible();
}

test.describe('AC3 the mobile menu', () => {
  test('AC3 opens with the languages, the theme switch and the close button, and moves the focus to "Close menu"', async ({
    page,
  }) => {
    await openPage(page);
    await expect(opener(page)).toHaveAttribute('aria-expanded', 'false');

    await openMenu(page);

    const dialog = menu(page);
    await expect(opener(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(dialog.getByRole('button', { name: 'Close menu' })).toBeFocused();
    await expect(dialog.getByRole('link', { name: 'Lantern Drivers' })).toHaveAttribute(
      'href',
      '/en',
    );
    const languages = dialog.getByRole('list', { name: 'Language' }).getByRole('link');
    await expect(languages).toHaveCount(6);
    await expect(languages).toHaveText([
      /English/,
      /Tiếng Việt/,
      /한국어/,
      /简体中文/,
      /日本語/,
      /Français/,
    ]);
    await expect(dialog.getByRole('group', { name: 'Theme' }).getByRole('button')).toHaveCount(3);
    // The menu is a modal on the top layer: the page behind it does not scroll.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe(
      'hidden',
    );
  });

  test('AC3 holds "Chat with us" to the WhatsApp of the api, and nothing when WhatsApp has no value', async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const settings = (await (
      await request.get(`${API_URL}/api/v1/site-settings`, { headers: API_HEADERS })
    ).json()) as ContactSettings;
    // With the message written in advance in the language of the page (AC14 of PCAR-152).
    const chatWithUs = chatWithUsOf(settings, 'en');
    // The web may ask before the api is up, and then shows its defaults for 60 seconds at most (NFR6). The closed
    // menu is out of the accessibility tree, so this waits on the icon of "Chat with us" in the bar.
    await expect
      .poll(
        async () => {
          await page.goto('/en');
          return page
            .getByRole('banner')
            .getByRole('link', { name: 'Chat with us' })
            .getAttribute('href', { timeout: 1_000 })
            .catch(() => null);
        },
        { timeout: 90_000, intervals: [5_000] },
      )
      .toBe(chatWithUs);

    await openPage(page);
    await openMenu(page);
    const chat = menu(page).getByRole('link', { name: 'Chat with us' });
    if (chatWithUs === null) {
      await expect(chat).toHaveCount(0);
      return;
    }
    await expect(chat).toHaveAttribute('href', chatWithUs);
    await expect(chat).toHaveAttribute('target', '_blank');
    // Across the panel, 56 px high (ld-btn--lg ld-btn--block).
    const [chatBox, menuBox] = await Promise.all([chat.boundingBox(), menu(page).boundingBox()]);
    expect(chatBox?.height).toBeCloseTo(56, 0);
    expect(chatBox?.width).toBeGreaterThan((menuBox?.width ?? 0) - 40);
  });

  test('AC3 closes with "Close menu" and gives the focus back to "Open menu"', async ({ page }) => {
    await openPage(page);
    await openMenu(page);

    await menu(page).getByRole('button', { name: 'Close menu' }).click();

    await expect(menu(page)).toBeHidden();
    await expect(opener(page)).toBeFocused();
    await expect(opener(page)).toHaveAttribute('aria-expanded', 'false');
  });

  test('AC3 closes with Escape and gives the focus back to "Open menu"', async ({ page }) => {
    await openPage(page);
    await openMenu(page);

    await page.keyboard.press('Escape');

    await expect(menu(page)).toBeHidden();
    await expect(opener(page)).toBeFocused();

    // And again: a second Escape after reopening closes it as well.
    await page.keyboard.press('Enter');
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();
    await expect(opener(page)).toBeFocused();
  });

  test('AC3 keeps Tab and Shift+Tab inside the menu', async ({ page }) => {
    await openPage(page);
    await openMenu(page);
    const inMenu = () =>
      page.evaluate(
        () => document.querySelector('dialog[open]')?.contains(document.activeElement) ?? false,
      );

    for (let step = 0; step < 15; step += 1) {
      await page.keyboard.press('Tab');
      expect(await inMenu(), `Tab ${step + 1}`).toBe(true);
    }
    for (let step = 0; step < 15; step += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await inMenu(), `Shift+Tab ${step + 1}`).toBe(true);
    }
  });

  test('AC3 "Open menu" and "Close menu" have touch targets of 44 × 44 px (NFR25)', async ({
    page,
  }) => {
    await openPage(page);
    const size = (selector: 'opener' | 'close') =>
      (selector === 'opener'
        ? opener(page)
        : menu(page).getByRole('button', { name: 'Close menu' })
      ).evaluate((button) => {
        const box = button.getBoundingClientRect();
        const before = getComputedStyle(button, '::before');
        return {
          width: Math.max(box.width, parseFloat(before.width) || 0),
          height: Math.max(box.height, parseFloat(before.height) || 0),
        };
      });

    for (const box of [await size('opener')]) {
      expect(box.width).toBeGreaterThanOrEqual(TAP_MIN);
      expect(box.height).toBeGreaterThanOrEqual(TAP_MIN);
    }
    await openMenu(page);
    const close = await size('close');
    expect(close.width).toBeGreaterThanOrEqual(TAP_MIN);
    expect(close.height).toBeGreaterThanOrEqual(TAP_MIN);
  });

  test('AC3 the open menu has no WCAG A or AA violation, in light and dark', async ({ page }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await openPage(page);
      await openMenu(page);
      // After the opening transition, so axe reads the colours of the panel at rest.
      await expect(menu(page)).toHaveCSS('opacity', '1');

      const { violations } = await new AxeBuilder({ page })
        .include('dialog[open]')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect(violations, colorScheme).toEqual([]);
    }
  });

  test('AC3 has no "Open menu" from 900 px, where the bar holds the theme button', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/en');

    await expect(opener(page)).toBeHidden();
    await expect(
      page.getByRole('banner').getByRole('button', { name: 'Switch to dark mode' }),
    ).toBeVisible();
  });
});

// The bar with "Open menu" fits the narrowest phone (review of PR #37): at 320 px the page does not scroll sideways and
// every control of the header is inside its glass, in each language. "Chat with us" shows here when the api has a
// WhatsApp; the stub api of site-settings.spec.ts checks the bar without it and with it on chosen values.
test.describe('AC3 the header with "Open menu" at 320 px', () => {
  test.use({ viewport: NARROWEST });

  for (const locale of LOCALES) {
    test(`AC3 at 320 px in ${locale}, the page does not scroll sideways and every control of the header is inside the glass`, async ({
      page,
    }) => {
      await openPage(page, `/${locale}`);

      await expect(
        page.getByRole('banner').getByRole('button', { name: openMenuName(locale) }),
      ).toBeVisible();
      await expectHeaderInsideGlass(page, locale);
    });
  }

  test('AC3 at 320 px the brand name shows in full and the buttons of the header keep touch targets of 44 px (NFR25)', async ({
    page,
  }) => {
    await openPage(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const banner = page.getByRole('banner');

    const wordmark = banner.getByRole('link', { name: 'Lantern Drivers' });
    const clipped = await wordmark.evaluate((link) => link.scrollWidth > link.clientWidth);
    expect(clipped).toBe(false);

    const areas = await banner
      .getByRole('button')
      .or(banner.getByRole('link', { name: 'Chat with us' }))
      .evaluateAll((controls) =>
        controls.map((control) => {
          const box = control.getBoundingClientRect();
          const before = getComputedStyle(control, '::before');
          const width = Math.max(box.width, parseFloat(before.width) || 0);
          const height = Math.max(box.height, parseFloat(before.height) || 0);
          const centre = box.left + box.width / 2;
          return {
            name: control.getAttribute('aria-label') ?? '',
            left: centre - width / 2,
            right: centre + width / 2,
            width,
            height,
          };
        }),
      );
    expect(areas.length).toBeGreaterThanOrEqual(2);
    areas.forEach((area, index) => {
      expect(area.width, area.name).toBeGreaterThanOrEqual(TAP_MIN);
      expect(area.height, area.name).toBeGreaterThanOrEqual(TAP_MIN);
      // Neighbouring touch areas may touch, never overlap.
      const next = areas[index + 1];
      if (next)
        expect(area.right, `${area.name} and ${next.name}`).toBeLessThanOrEqual(next.left + 0.5);
    });
  });
});

test.describe('AC6 links of the mobile menu', () => {
  test('AC6 every internal link of the mobile menu answers 200', async ({ page, request }) => {
    await openPage(page);
    await openMenu(page);

    const hrefs = await menu(page)
      .locator('a[href]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    const internal = [...new Set(hrefs.filter((href) => href.startsWith('/')))];

    expect(internal.sort()).toEqual([
      '/en',
      '/en/day-trips',
      '/en/routes',
      '/fr',
      '/ja',
      '/ko',
      '/vi',
      '/zh',
    ]);
    for (const href of internal) {
      const response = await request.get(href, { maxRedirects: 0 });
      expect(response.status(), href).toBe(200);
    }
  });

  test('AC6 the mobile menu shows no item of a page not made yet', async ({ page }) => {
    await openPage(page);
    await openMenu(page);

    const dialog = menu(page);
    await expect(dialog.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveText([
      'Routes',
      'Day trips',
    ]);
    for (const item of PAGES_NOT_MADE) {
      await expect(dialog.getByRole('link', { name: item, exact: true })).toHaveCount(0);
      await expect(dialog.getByText(item, { exact: true })).toHaveCount(0);
    }
  });
});
