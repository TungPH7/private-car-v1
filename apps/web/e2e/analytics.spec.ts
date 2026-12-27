import { type BrowserContext, expect, type Page } from '@playwright/test';

import { appInChooser, clickChat } from './support/chats';
import { linkExample } from './support/contact';
import { test } from './support/fixtures';
import { GTAG_SCRIPT, isGoogle } from './support/google';

// GA4 and Google Ads (Story PCAR-43 of PCAR-8): a click on a contact channel, in the header (USR-HOME01.6), the mobile
// menu (USR-HOME01.7) or the footer (USR-HOME01.15), sends generate_lead with its channel and its place, and the channel
// opens at once (AC36); with no ID, the web loads nothing of Google (AC37); with IDs, nothing of Google comes before the
// load event of the page, and Consent Mode comes before any other command (AC38, NFR21).
//
// The web this machine runs for the tests tagged @local has the fake IDs of project.yaml, G-TEST000000 and
// AW-000000000, which belong to no property; Development has none, so AC37 runs there. No test sends anything to Google:
// the context of every test answers each request to a host of Google here (support/google.ts), gtag.js with an empty
// script, so the commands the web pushed stay in window.dataLayer for the test to read, and no hit leaves the machine.
// The pages of the chat apps are stubbed too.

/** The hosts of the chat apps of the contact channels (plan of PCAR-8, "Kênh liên hệ"). */
const CHAT_HOSTS = new Set(['wa.me', 'zalo.me', 'm.me', 'pf.kakao.com', 'line.me']);
/** How long after the load event the web loads gtag.js when the visitor does not click (src/lib/analytics/gtag.ts). */
const GTAG_DELAY_AFTER_LOAD_MS = 5_000;

/** The URLs of the requests of the context to Google from now on, in order, each answered by the stub of its context. */
function recordGoogle(context: BrowserContext): string[] {
  const requests: string[] = [];
  context.on('request', (request) => {
    if (isGoogle(request.url())) requests.push(request.url());
  });
  return requests;
}

/** Answers the pages of the chat apps here, so a click on a channel opens no page of theirs. */
async function stubChats(context: BrowserContext): Promise<void> {
  await context.route(
    (url) => CHAT_HOSTS.has(url.hostname),
    (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Chat</title>' }),
  );
}

/** The commands the web pushed to the data layer, each as the array of its arguments. */
function dataLayerOf(page: Page): Promise<unknown[][] | undefined> {
  return page.evaluate(() => {
    const dataLayer = (window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer;
    return dataLayer?.map((entry) => Array.from(entry));
  });
}

/** The parameters of each generate_lead in the data layer, in order. */
async function leadsOf(page: Page): Promise<unknown[]> {
  return ((await dataLayerOf(page)) ?? [])
    .filter(([command, name]) => command === 'event' && name === 'generate_lead')
    .map(([, , params]) => params);
}

/**
 * Records, for each click from now on, whether the web held the link back, read after its handlers. Headless Chrome
 * has no app for a call, so the click on a tel: link stops there, once recorded.
 */
async function recordClicks(page: Page) {
  await page.evaluate(() => {
    const record = window as unknown as { clicksPrevented: boolean[] };
    record.clicksPrevented = [];
    window.addEventListener('click', (event) => {
      record.clicksPrevented.push(event.defaultPrevented);
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (link?.href.startsWith('tel:')) event.preventDefault();
    });
  });
}

function clicksPreventedOf(page: Page): Promise<boolean[]> {
  return page.evaluate(() => (window as unknown as { clicksPrevented: boolean[] }).clicksPrevented);
}

/**
 * Opens /en once the web shows the channels of the api, and waits for hydration, when the theme switch of the footer
 * presses the choice saved: the web may have asked before the api was up, and then shows its defaults for 60 seconds at
 * most (NFR6).
 */
async function openWithChannels(page: Page) {
  await expect
    .poll(
      async () => {
        await page.goto('/en');
        return page.getByRole('contentinfo').getByRole('link', { name: 'WhatsApp' }).count();
      },
      { timeout: 90_000, intervals: [5_000] },
    )
    .toBe(1);
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout: 30_000,
  });
}

test.describe('AC36 generate_lead of the contact channels @local', () => {
  test.describe.configure({ timeout: 150_000 });

  test('AC36 a click on each channel of the footer sends generate_lead with the channel and footer, and the channel opens', async ({
    page,
  }) => {
    await stubChats(page.context());
    await openWithChannels(page);
    await recordClicks(page);
    const footer = page.getByRole('contentinfo');

    for (const name of ['WhatsApp', 'KakaoTalk', 'LINE', 'Zalo', 'Messenger']) {
      // On a computer LINE opens the page of the account, with a QR code to scan (AC14 of PCAR-152).
      const opens =
        name === 'LINE'
          ? linkExample('LINE with no message opens the page of the account').href
          : undefined;
      await clickChat(page, footer.getByRole('link', { name }), opens);
    }
    await footer.getByRole('link', { name: 'Call' }).click();

    await expect
      .poll(() => leadsOf(page))
      .toEqual([
        { lead_source: 'whatsapp', lead_location: 'footer' },
        { lead_source: 'kakaotalk', lead_location: 'footer' },
        { lead_source: 'line', lead_location: 'footer' },
        { lead_source: 'zalo', lead_location: 'footer' },
        { lead_source: 'messenger', lead_location: 'footer' },
        { lead_source: 'phone', lead_location: 'footer' },
      ]);
    // The web held back none of the six clicks to send its event first.
    expect(await clicksPreventedOf(page)).toEqual([false, false, false, false, false, false]);
  });

  test('AC36 WhatsApp in the chooser that Chat with us of the header opens sends generate_lead with whatsapp and header', async ({
    page,
  }) => {
    await stubChats(page.context());
    await openWithChannels(page);

    await page.getByRole('banner').getByRole('button', { name: 'Chat with us' }).click();
    await clickChat(page, appInChooser(page, 'WhatsApp'));

    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'whatsapp', lead_location: 'header' }]);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('AC36 WhatsApp in the chooser that Chat with us of the mobile menu opens sends generate_lead with whatsapp and mobile_menu', async ({
      page,
    }) => {
      await stubChats(page.context());
      await openWithChannels(page);
      await page.getByRole('banner').getByRole('button', { name: 'Open menu' }).click();
      const menu = page.getByRole('dialog', { name: 'Menu' });
      await expect(menu).toBeVisible();

      await menu.getByRole('button', { name: 'Chat with us' }).click();
      await clickChat(page, appInChooser(page, 'WhatsApp'));

      await expect
        .poll(() => leadsOf(page))
        .toEqual([{ lead_source: 'whatsapp', lead_location: 'mobile_menu' }]);
    });
  });
});

test.describe('AC38 nothing of Google before the load event @local', () => {
  test.describe.configure({ timeout: 150_000 });

  test('AC38 sends no request to Google before the load event, then loads gtag.js with Consent Mode before any other command', async ({
    page,
  }) => {
    // The requests to Google and the load event of the page, in the order the browser reports them.
    const order: string[] = [];
    page.on('request', (request) => {
      if (isGoogle(request.url())) order.push(request.url());
    });
    page.on('load', () => order.push('load'));

    await page.goto('/en');
    expect(order[0]).toBe('load');
    // With no click, gtag.js loads 5 seconds after the load event.
    await expect
      .poll(() => order.some((url) => GTAG_SCRIPT.test(url)), {
        timeout: GTAG_DELAY_AFTER_LOAD_MS * 3,
      })
      .toBe(true);
    expect(order.indexOf('load')).toBe(0);

    const [deniedDefault, grantedDefault, js, ...configs] = (await dataLayerOf(page)) ?? [];
    expect(deniedDefault?.slice(0, 2)).toEqual(['consent', 'default']);
    expect(deniedDefault?.[2]).toMatchObject({
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
      region: expect.arrayContaining(['DE', 'FR', 'GB', 'CH', 'NO']),
    });
    expect(grantedDefault).toEqual([
      'consent',
      'default',
      {
        ad_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted',
        analytics_storage: 'granted',
      },
    ]);
    expect(js?.[0]).toBe('js');
    expect(configs.map(([command]) => command)).toEqual(configs.map(() => 'config'));
    expect(configs.length).toBeGreaterThan(0);
  });
});

/** Whether the tests run on an environment: Development has no GA4 or Google Ads ID, the web this machine runs has. */
const ON_ENVIRONMENT = Boolean(process.env.E2E_BASE_URL);

test.describe('AC37 an environment with no ID', () => {
  test.skip(!ON_ENVIRONMENT, 'reason: AC37 needs a web with no ID, as on Development');
  test.describe.configure({ timeout: 150_000 });

  test('AC37 loads no script of Google and sends no event, after a click on a channel and more than 5 seconds', async ({
    page,
  }) => {
    const google = recordGoogle(page.context());
    await stubChats(page.context());
    await page.goto('/en');
    await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
      timeout: 30_000,
    });

    // Development may have no channel: a click on the page is then the click of the visitor.
    const channel = page.getByRole('contentinfo').locator('a[target="_blank"]').first();
    if ((await channel.count()) > 0) await clickChat(page, channel);
    else await page.getByRole('heading', { level: 1 }).click();
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(GTAG_DELAY_AFTER_LOAD_MS + 1_000);

    expect(google).toEqual([]);
    expect(await dataLayerOf(page)).toBeUndefined();
    await expect(page.locator('script[src*="googletagmanager"]')).toHaveCount(0);
  });
});
