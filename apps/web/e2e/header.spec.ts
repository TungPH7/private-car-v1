import { expect } from '@playwright/test';

import { appInChooser, chooserOf, openHydrated } from './support/chats';
import { channelLinksOf, type ContactSettings } from './support/contact';
import { test } from './support/fixtures';

// The header of the web (Story PCAR-20 of PCAR-8, USR-HOME01.1 to .6 without the main menu [3]): "Chat with us" opens
// the app chooser (AC12 of PCAR-152) and does not show when the configuration has no channel (AC4, AC31); every internal link of
// the header and the footer answers 200, and no item of a page not made yet shows (AC6). Since Epic PCAR-52 (Story
// PCAR-75), "Routes" of the main menu and the column "Popular routes" of the footer have their page, so they show, and
// since Epic PCAR-104 (Story PCAR-116) "Day trips" and "Popular day trips"; their own tests are in main-menu.spec.ts
// (AC15 of PCAR-52, AC3 of PCAR-104). Since Epic PCAR-152 (Story PCAR-157) the footer has "Help" and the legal links:
// their tests are in info-pages.spec.ts (AC4 of PCAR-152), and "Contact" since Story PCAR-159.
// Since Epic PCAR-154 (Story PCAR-181) the main menu and "Help" have "Cars" and "Drivers" (AC9 of PCAR-154, in
// main-menu.spec.ts). These tests read the api the web reads, so they hold whatever its channels are; the cases with and without a channel on chosen values run on a stub api, in site-settings.spec.ts.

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
const PAGES_NOT_MADE = ['Fleet', 'Reviews', 'Travel guide'];

test.describe('AC4 Chat with us in the header', () => {
  test.describe.configure({ timeout: 120_000 });

  test('AC4 Chat with us follows the channels of the api, and opens the app chooser', async ({
    page,
    request,
  }) => {
    const settings = (await (
      await request.get(`${API_URL}/api/v1/site-settings`, { headers: API_HEADERS })
    ).json()) as ContactSettings;
    // With the message written in advance in the language of the page (AC14 of PCAR-152).
    const channels = channelLinksOf(settings, 'en');
    const banner = page.getByRole('banner');
    const chat = banner.getByRole('button', { name: 'Chat with us' });
    // The web may ask before the api is up, and then shows its defaults for 60 seconds at most (NFR6).
    await expect
      .poll(
        async () => {
          await openHydrated(page, '/en', 30_000);
          return chat.count();
        },
        { timeout: 90_000, intervals: [5_000] },
      )
      .toBe(channels.length > 0 ? 1 : 0);
    if (channels.length === 0) return;

    await chat.click();
    await expect(chooserOf(page)).toBeVisible({ timeout: 30_000 });
    for (const [name, href] of channels) {
      // WeChat opens its ID and its QR code in the chooser, not a link (AC15 of PCAR-152).
      if (name === 'WeChat') continue;
      await expect(appInChooser(page, name), name).toHaveAttribute('href', href);
    }
  });
});

test.describe('AC6 links of the header and the footer', () => {
  test('AC6 every internal link of the header and the footer answers 200', async ({
    page,
    request,
  }) => {
    // Since Epic PCAR-52 the links include the route list and up to five route pages, each compiled on its first
    // request by the dev server.
    test.setTimeout(120_000);
    await page.goto('/en');

    // The rows of the language list are links too, in the HTML even while the list is closed.
    const hrefs = await page
      .locator('header a[href], footer a[href]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    const internal = [...new Set(hrefs.filter((href) => href.startsWith('/')))];

    expect(internal.length).toBeGreaterThan(0);
    for (const href of internal) {
      const response = await request.get(href, { maxRedirects: 0 });
      expect(response.status(), href).toBe(200);
    }
  });

  test('AC6 the header and the footer show no item of a page not made yet', async ({ page }) => {
    await page.goto('/en');

    // The main menu holds the four items with a page (AC15 of PCAR-52, AC3 of PCAR-104, AC9 of PCAR-154).
    await expect(
      page.getByRole('banner').getByRole('navigation', { name: 'Main' }).getByRole('link'),
    ).toHaveText(['Routes', 'Day trips', 'Cars', 'Drivers']);
    for (const region of [page.getByRole('banner'), page.getByRole('contentinfo')]) {
      for (const item of PAGES_NOT_MADE) {
        await expect(region.getByRole('link', { name: item, exact: true })).toHaveCount(0);
        await expect(region.getByText(item, { exact: true })).toHaveCount(0);
      }
    }
  });
});
