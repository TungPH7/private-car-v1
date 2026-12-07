import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

import { collectErrors, ENGINES, newEngineContext } from './support/engines';
import { expectHeaderInsideGlass, LOCALES, NARROWEST } from './support/header-fit';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_WEB_URL,
} from './support/stub-site';

// The brand and the contact channels of the web come from the configuration of the api (Story PCAR-17 of PCAR-8),
// "Chat with us" of the header too (PCAR-20, AC4):
// the footer (USR-HOME01.14, .15, .19), the <title>, Open Graph and JSON-LD show the values of the api (AC30); a channel
// with no value, or a malformed one, has no link anywhere (AC31, NFR11); and the page answers 200 when the api does not
// answer, with the last values it read or the defaults of the web (AC25, NFR6). When the values change in the api, the
// api calls the revalidation webhook of the web, and the web shows the new values within 30 seconds (AC30, NFR5, NFR12,
// PCAR-35). Tags and metadata are read on the HTML of the response, before any script runs (SEO section of the SPEC).

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = process.env.E2E_API_URL ?? `http://localhost:${3001 + OFFSET}`;
const USER = process.env.E2E_HTTP_USER;
const PASSWORD = process.env.E2E_HTTP_PASSWORD;
// The basic auth of the api host of an environment, sent to that host only.
const API_HEADERS: Record<string, string> =
  process.env.E2E_API_URL && USER && PASSWORD
    ? { authorization: `Basic ${Buffer.from(`${USER}:${PASSWORD}`).toString('base64')}` }
    : {};

type Channel = 'whatsapp' | 'kakaotalk' | 'line' | 'zalo' | 'messenger' | 'phone';

// The patterns of the plan of PCAR-8 ("Kênh liên hệ"), in the order of the buttons of USR-HOME01.15.
const PATTERNS: [Channel, string, (value: string) => string][] = [
  ['whatsapp', 'WhatsApp', (number) => `https://wa.me/${number}`],
  ['kakaotalk', 'KakaoTalk', (id) => `https://pf.kakao.com/${id}`],
  ['line', 'LINE', (id) => `https://line.me/R/ti/p/@${id}`],
  ['zalo', 'Zalo', (number) => `https://zalo.me/${number}`],
  ['messenger', 'Messenger', (id) => `https://m.me/${id}`],
  ['phone', 'Call', (number) => `tel:+${number}`],
];

/** The hosts of the links of each channel, to check that a channel left out has no link anywhere on the page. */
const LINK_PREFIXES: Record<Channel, string> = {
  whatsapp: 'https://wa.me/',
  kakaotalk: 'https://pf.kakao.com/',
  line: 'https://line.me/',
  zalo: 'https://zalo.me/',
  messenger: 'https://m.me/',
  phone: 'tel:',
};

interface Settings {
  brandName: string;
  contactChannels: Partial<Record<Channel, string>>;
}

/** The `<head>` of an HTML document, as the server sent it. */
function headOf(html: string): string {
  return html.slice(0, html.indexOf('</head>'));
}

function titleOf(html: string): string | undefined {
  return /<title>([^<]*)<\/title>/.exec(headOf(html))?.[1];
}

function ogSiteNameOf(html: string): string | undefined {
  return /<meta property="og:site_name" content="([^"]*)"/.exec(headOf(html))?.[1];
}

/** Every JSON-LD block of the page, parsed. */
function jsonLdOf(html: string): Record<string, unknown>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
    ([, json]) => JSON.parse(json ?? '{}') as Record<string, unknown>,
  );
}

/** An entity of the JSON-LD of the page, which holds them in one `@graph` (SEO section of the SPEC). */
function entity(html: string, type: string): Record<string, unknown> | undefined {
  return jsonLdOf(html)
    .flatMap((block) => (block['@graph'] as Record<string, unknown>[] | undefined) ?? [block])
    .find((node) => node['@type'] === type);
}

/** The links of the chat buttons of the footer, read on the HTML of the response. */
function footerHrefsOf(html: string): string[] {
  const footer = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  return [...footer.matchAll(/class="ld-chat__btn" href="([^"]+)"/g)].map(([, href]) => href ?? '');
}

/** The text and the link of every chat button of the footer, in order. */
async function footerChannels(page: Page): Promise<[string, string | null][]> {
  const links = page.getByRole('contentinfo').locator('.ld-chat a');
  return Promise.all(
    (await links.all()).map(
      async (link) =>
        [(await link.innerText()).trim(), await link.getAttribute('href')] as [
          string,
          string | null,
        ],
    ),
  );
}

/** The buttons the footer should show for these channels: label and link, in the order of the design. */
function expectedChannels(channels: Settings['contactChannels']): [string, string][] {
  return PATTERNS.flatMap(([channel, label, toHref]) => {
    const value = channels[channel];
    return value ? [[label, toHref(value)] as [string, string]] : [];
  });
}

test.describe('AC30 the web shows the brand and the channels of the api', () => {
  test.describe.configure({ timeout: 120_000 });

  test('AC30 the footer, title, Open Graph and JSON-LD of /en show the values of the api', async ({
    page,
    request,
  }) => {
    const apiResponse = await request.get(`${API_URL}/api/v1/site-settings`, {
      headers: API_HEADERS,
    });
    expect(apiResponse.status()).toBe(200);
    const settings = (await apiResponse.json()) as Settings;

    // Playwright starts the web and the api together, and the web may ask before the api is up: it then shows its
    // defaults for 60 seconds at most before it asks again (NFR6).
    await expect
      .poll(async () => footerHrefsOf(await (await request.get('/en')).text()), {
        timeout: 90_000,
        intervals: [5_000],
      })
      .toEqual(expectedChannels(settings.contactChannels).map(([, href]) => href));

    const response = await page.goto('/en');
    expect(response?.status()).toBe(200);
    const html = (await response?.text()) ?? '';

    expect(titleOf(html)).toMatch(new RegExp(` · ${settings.brandName}$`));
    expect(ogSiteNameOf(html)).toBe(settings.brandName);
    expect(entity(html, 'Organization')).toMatchObject({ name: settings.brandName });
    expect(entity(html, 'WebSite')).toMatchObject({ name: settings.brandName });
    const phone = settings.contactChannels.phone;
    expect(entity(html, 'Organization')?.telephone).toBe(phone ? `+${phone}` : undefined);

    const footer = page.getByRole('contentinfo');
    await expect(footer.locator('.ld-wordmark')).toHaveText(settings.brandName);
    await expect(footer.getByText(new RegExp(`^© \\d{4} ${settings.brandName}$`))).toBeVisible();
    expect(await footerChannels(page)).toEqual(expectedChannels(settings.contactChannels));
  });

  test('AC31 a channel with no value in the api has no link anywhere on /en', async ({
    page,
    request,
  }) => {
    const settings = (await (
      await request.get(`${API_URL}/api/v1/site-settings`, { headers: API_HEADERS })
    ).json()) as Settings;
    const html = (await (await page.goto('/en'))?.text()) ?? '';

    for (const [channel] of PATTERNS) {
      if (!settings.contactChannels[channel])
        expect(html, channel).not.toContain(LINK_PREFIXES[channel]);
    }
  });
});

// A web of its own on a stub api: the steps below run in order on the same server, and the build takes a while.
test.describe('AC25, AC30 and AC31 on a stub api @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(600_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi();
    await buildWeb(webDir);
    web = await startWeb(webDir);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  test('AC25 the page answers 200 with the defaults of the web when the api has never answered', async ({
    page,
  }) => {
    const response = await page.goto(`${STUB_WEB_URL}/en`);
    expect(response?.status()).toBe(200);
    const html = (await response?.text()) ?? '';

    expect(titleOf(html)).toMatch(/ · Lantern Drivers$/);
    expect(entity(html, 'Organization')).not.toHaveProperty('telephone');
    await expect(page.getByRole('contentinfo').locator('.ld-wordmark')).toHaveText(
      'Lantern Drivers',
    );
    expect(await footerChannels(page)).toEqual([]);
    for (const prefix of Object.values(LINK_PREFIXES)) expect(html).not.toContain(prefix);
  });

  test('AC4 the header has no Chat with us when WhatsApp has no value', async ({ page }) => {
    await page.goto(`${STUB_WEB_URL}/en`);

    const banner = page.getByRole('banner');
    // The wordmark of the bar: the closed mobile menu holds a second one, which a role query leaves out (PCAR-22).
    await expect(banner.getByRole('link', { name: 'Lantern Drivers' })).toHaveText(
      'Lantern Drivers',
    );
    await expect(banner.getByRole('link', { name: 'Chat with us' })).toHaveCount(0);
    expect(await banner.innerHTML()).not.toContain('wa.me');
  });

  test('AC3 at 320 px with no Chat with us, the header fits its glass in every language', async ({
    page,
  }) => {
    await page.setViewportSize(NARROWEST);
    for (const locale of LOCALES) {
      await page.goto(`${STUB_WEB_URL}/${locale}`);
      await expect(page.getByRole('banner').locator('a[href*="wa.me"]')).toHaveCount(0);
      await expectHeaderInsideGlass(page, `${locale} without Chat with us`);
    }
  });

  test('AC31 once the api answers, only its well-formed channels with a value show, within 60 seconds', async ({
    page,
  }) => {
    api?.setMode({
      kind: 'answer',
      body: {
        brandName: 'Stub Coast Cars',
        holidayTheme: 'default',
        // Zalo, KakaoTalk and Messenger have no value; LINE has a malformed one, a URL.
        contactChannels: {
          whatsapp: '15555550100',
          phone: '15555550102',
          line: 'https://evil.example/phish',
        },
        updatedAt: '2026-12-06T10:00:00Z',
      },
    });

    // The defaults stay 60 seconds at most, then the web asks the api again (NFR6).
    await expect
      .poll(async () => titleOf(await (await page.request.get(`${STUB_WEB_URL}/en`)).text()), {
        timeout: 90_000,
        intervals: [5_000],
      })
      .toMatch(/ · Stub Coast Cars$/);

    const response = await page.goto(`${STUB_WEB_URL}/en`);
    const html = (await response?.text()) ?? '';
    expect(await footerChannels(page)).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Call', 'tel:+15555550102'],
    ]);
    expect(entity(html, 'Organization')).toMatchObject({ telephone: '+15555550102' });
    for (const channel of ['line', 'zalo', 'kakaotalk', 'messenger'] as const) {
      expect(html, channel).not.toContain(LINK_PREFIXES[channel]);
    }
    expect(html).not.toContain('evil.example');
  });

  test('AC4 Chat with us in the header opens the WhatsApp of the api, in a new tab', async ({
    page,
  }) => {
    await page.goto(`${STUB_WEB_URL}/en`);
    // The page of WhatsApp is stubbed, so the test does not leave the machine.
    await page
      .context()
      .route('https://wa.me/**', (route) =>
        route.fulfill({ status: 200, contentType: 'text/html', body: '<title>WhatsApp</title>' }),
      );

    const chat = page.getByRole('banner').getByRole('link', { name: 'Chat with us' });
    await expect(chat).toHaveText('Chat with us');
    const [popup] = await Promise.all([page.waitForEvent('popup'), chat.click()]);
    expect(popup.url()).toBe('https://wa.me/15555550100');
  });

  test('AC4 Chat with us keeps its icon only at 390 px, with the same name', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${STUB_WEB_URL}/en`);

    const chat = page.getByRole('banner').getByRole('link', { name: 'Chat with us' });
    await expect(chat).toBeVisible();
    await expect(chat.getByText('Chat with us')).toBeHidden();
    const box = await chat.boundingBox();
    expect(box?.width).toBe(box?.height);
  });

  test('AC3 at 320 px with Chat with us, the header fits its glass in every language', async ({
    page,
  }) => {
    await page.setViewportSize(NARROWEST);
    for (const locale of LOCALES) {
      await page.goto(`${STUB_WEB_URL}/${locale}`);
      await expect(page.getByRole('banner').getByRole('link').last()).toHaveAttribute(
        'href',
        'https://wa.me/15555550100',
      );
      await expectHeaderInsideGlass(page, `${locale} with Chat with us`);
    }
  });

  // The dev server of the other tests of AC7 allows eval, which React needs there; production does not, and Firefox
  // logs every eval the CSP blocks as an error of the console (QA of PCAR-23). WebKit is not here: the CSP of
  // production upgrades http subresources to https, which WebKit does on http://localhost too, so this server cannot
  // serve it; it runs on the dev server and on the environments.
  for (const engine of ['chromium', 'firefox'] as const) {
    test(`AC7 ${engine} shows the home page with no console error under the CSP of production`, async () => {
      const browser = await ENGINES[engine].launch();
      try {
        for (const viewport of [
          { width: 390, height: 844 },
          { width: 1440, height: 900 },
        ]) {
          const context = await newEngineContext(browser, { viewport, baseURL: STUB_WEB_URL });
          const page = await context.newPage();
          const errors = collectErrors(page);

          const response = await page.goto('/en');
          expect(response?.headers()['content-security-policy']).not.toContain('unsafe-eval');
          // Hydrated: the theme switch of the footer presses the choice saved.
          await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(
            1,
          );
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          expect(errors, `${viewport.width}px`).toEqual([]);
          await context.close();
        }
      } finally {
        await browser.close();
      }
    });
  }

  test('AC25 the page answers 200 with the last values it read when the api stops answering', async ({
    page,
  }) => {
    api?.setMode({ kind: 'hang' });

    const response = await page.goto(`${STUB_WEB_URL}/en`);
    expect(response?.status()).toBe(200);
    const html = (await response?.text()) ?? '';

    expect(titleOf(html)).toMatch(/ · Stub Coast Cars$/);
    await expect(page.getByRole('contentinfo').locator('.ld-wordmark')).toHaveText(
      'Stub Coast Cars',
    );
    expect(await footerChannels(page)).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Call', 'tel:+15555550102'],
    ]);
  });

  // The values the api holds after the owner changes them; the web still holds Stub Coast Cars, fresh for 15 minutes.
  const CHANGED_SETTINGS = {
    brandName: 'Harbor Night Rides',
    holidayTheme: 'default',
    contactChannels: { whatsapp: '15555550199', zalo: '84901234567' },
    updatedAt: '2026-12-07T09:30:00Z',
  };

  test('AC30 a call of the webhook without the secret, or by GET, changes nothing on the page', async ({
    page,
  }) => {
    api?.setMode({ kind: 'answer', body: CHANGED_SETTINGS });

    const wrongSecret = await page.request.post(`${STUB_WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${'0'.repeat(64)}` },
      data: { tags: ['brand', 'holiday-theme'] },
    });
    expect(wrongSecret.status()).toBe(401);
    expect(await wrongSecret.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });

    const get = await page.request.get(`${STUB_WEB_URL}/api/revalidate`);
    expect(get.status()).toBe(405);
    expect(get.headers()['allow']).toBe('POST');

    const html = await (await page.request.get(`${STUB_WEB_URL}/en`)).text();
    expect(titleOf(html)).toMatch(/ · Stub Coast Cars$/);
  });

  test('AC30 once the api calls the webhook, the page shows the new brand and channels within 30 seconds', async ({
    page,
  }) => {
    api?.setMode({ kind: 'answer', body: CHANGED_SETTINGS });

    // The call the api makes when it starts: both tags, with the secret of the environment.
    const webhook = await page.request.post(`${STUB_WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: ['brand', 'holiday-theme'] },
    });
    expect(webhook.status()).toBe(200);
    expect(await webhook.json()).toEqual({ revalidated: ['brand', 'holiday-theme'] });

    await expect
      .poll(async () => titleOf(await (await page.request.get(`${STUB_WEB_URL}/en`)).text()), {
        timeout: 30_000,
        intervals: [1_000],
      })
      .toMatch(/ · Harbor Night Rides$/);

    const response = await page.goto(`${STUB_WEB_URL}/en`);
    const html = (await response?.text()) ?? '';
    expect(ogSiteNameOf(html)).toBe('Harbor Night Rides');
    expect(entity(html, 'Organization')).toMatchObject({ name: 'Harbor Night Rides' });
    expect(entity(html, 'Organization')).not.toHaveProperty('telephone');
    expect(entity(html, 'WebSite')).toMatchObject({ name: 'Harbor Night Rides' });
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Harbor Night Rides' }),
    ).toHaveText('Harbor Night Rides');
    await expect(page.getByRole('contentinfo').locator('.ld-wordmark')).toHaveText(
      'Harbor Night Rides',
    );
    expect(await footerChannels(page)).toEqual([
      ['WhatsApp', 'https://wa.me/15555550199'],
      ['Zalo', 'https://zalo.me/84901234567'],
    ]);
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Chat with us' }),
    ).toHaveAttribute('href', 'https://wa.me/15555550199');
    expect(html).not.toContain('tel:');
  });
});
