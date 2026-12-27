import { expect } from '@playwright/test';

import { chatWithUsOf, type ContactSettings } from './support/contact';
import { test } from './support/fixtures';

// The header of the web (Story PCAR-20 of PCAR-8, USR-HOME01.1 to .6 without the main menu [3]): "Chat with us" opens
// the WhatsApp of the configuration and does not show when WhatsApp has no value (AC4, AC31); every internal link of
// the header and the footer answers 200, and no item of a page not made yet shows (AC6). Since Epic PCAR-52 (Story
// PCAR-75), "Routes" of the main menu and the column "Popular routes" of the footer have their page, so they show, and
// since Epic PCAR-104 (Story PCAR-116) "Day trips" and "Popular day trips"; their own tests are in main-menu.spec.ts
// (AC15 of PCAR-52, AC3 of PCAR-104). Since Epic PCAR-152 (Story PCAR-157) the footer has "Help" and the legal links:
// their tests are in info-pages.spec.ts (AC4 of PCAR-152), and "Contact" since Story PCAR-159. These tests read the api the web reads, so they hold whatever
// its channels are; the cases with and without WhatsApp on chosen values run on a stub api, in site-settings.spec.ts.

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
  'About us',
  'How booking works',
  'FAQ',
];

test.describe('AC4 Chat with us in the header', () => {
  test.describe.configure({ timeout: 120_000 });

  test('AC4 Chat with us follows the WhatsApp value of the api', async ({ page, request }) => {
    const settings = (await (
      await request.get(`${API_URL}/api/v1/site-settings`, { headers: API_HEADERS })
    ).json()) as ContactSettings;
    // With the message written in advance in the language of the page (AC14 of PCAR-152).
    const chatWithUs = chatWithUsOf(settings, 'en');
    // The web may ask before the api is up, and then shows its defaults for 60 seconds at most (NFR6).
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

    const banner = page.getByRole('banner');
    if (chatWithUs === null) {
      await expect(banner.getByRole('link', { name: 'Chat with us' })).toHaveCount(0);
      expect(await banner.innerHTML()).not.toContain('wa.me');
      return;
    }

    // WhatsApp opens in a new tab; its page is stubbed, so the test does not leave the machine.
    await page
      .context()
      .route('https://wa.me/**', (route) =>
        route.fulfill({ status: 200, contentType: 'text/html', body: '<title>WhatsApp</title>' }),
      );
    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      banner.getByRole('link', { name: 'Chat with us' }).click(),
    ]);
    expect(popup.url()).toBe(new URL(chatWithUs).href);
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

    // The main menu holds the two items with a page (AC15 of PCAR-52, AC3 of PCAR-104).
    await expect(
      page.getByRole('banner').getByRole('navigation', { name: 'Main' }).getByRole('link'),
    ).toHaveText(['Routes', 'Day trips']);
    for (const region of [page.getByRole('banner'), page.getByRole('contentinfo')]) {
      for (const item of PAGES_NOT_MADE) {
        await expect(region.getByRole('link', { name: item, exact: true })).toHaveCount(0);
        await expect(region.getByText(item, { exact: true })).toHaveCount(0);
      }
    }
  });
});
