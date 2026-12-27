import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import {
  type APIRequestContext,
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';

import { scanWcag } from './support/axe';
import { clickChat, leadsOf, openHydrated, stubChats } from './support/chats';
import { type ContactSettings, linkExample } from './support/contact';
import { collectErrors, type Engine, ENGINES, newEngineContext } from './support/engines';
import { test } from './support/fixtures';
import { htmlOf } from './support/html';
import { cutTexts, smallTargets } from './support/page-checks';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-152 (Story PCAR-160): the floating contact button and the app chooser (USR-BOOK01), which "Chat with us" of
// the header and the mobile menu (USR-HOME01.6, .7) and every button of WeChat open too:
// - AC12: the apps in the order of the language, on every page and on the 404; from 900 px a panel, under it a sheet;
//   nothing at all when no channel shows.
// - AC13: how it closes, where the focus goes, and what the page behind it does.
// - AC14: the message of the page in each app that takes one.
// - AC15: WeChat, whose code loads only once its section opens.
// - AC16: where the floating button hides.
// - AC17: the leads of the chooser.
// - AC27: axe in the light, the dark and the Christmas theme; at 390 px in the six languages.
// - NFR1, NFR16, NFR17: its script after the load of the page, with none, and at 320 px.
//
// AC12 to AC16 run in Chromium, Firefox and WebKit, on a phone and a computer. Tagged @local: they read the contact
// settings of the seed of the api, or an api with chosen settings. support/chats.ts answers the chat apps here.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;

const PHONE = { width: 390, height: 844 };
const NARROWEST = { width: 320, height: 640 };
const DESKTOP = { width: 1440, height: 900 };
const DEVICES = [
  { device: 'phone', viewport: PHONE, userAgent: devices['iPhone 15'].userAgent },
  { device: 'computer', viewport: DESKTOP, userAgent: undefined },
] as const;

/** The apps of the chooser in the order of each language (USR-BOOK01.5), with the title of the chooser. */
const CHOOSER = {
  en: {
    title: 'Chat with us',
    apps: ['WhatsApp', 'Messenger', 'KakaoTalk', 'LINE', 'WeChat', 'Zalo', 'Call'],
  },
  vi: {
    title: 'Nhắn cho chúng tôi',
    apps: ['Zalo', 'Messenger', 'WhatsApp', 'KakaoTalk', 'LINE', 'WeChat', 'Gọi điện'],
  },
  ko: {
    title: '채팅 문의',
    apps: ['KakaoTalk', 'WhatsApp', 'LINE', 'Messenger', 'WeChat', 'Zalo', '전화하기'],
  },
  zh: {
    title: '联系我们',
    apps: ['WeChat', 'WhatsApp', 'LINE', 'Messenger', 'KakaoTalk', 'Zalo', '致电'],
  },
  ja: {
    title: 'チャットで問い合わせ',
    apps: ['LINE', 'WhatsApp', 'Messenger', 'KakaoTalk', 'WeChat', 'Zalo', '電話する'],
  },
  fr: {
    title: 'Discuter avec nous',
    apps: ['WhatsApp', 'Messenger', 'KakaoTalk', 'LINE', 'WeChat', 'Zalo', 'Appeler'],
  },
} as const;

/** What the seed of the api gives WeChat (R__seed_dev_contact_channels.sql). */
const WECHAT_ID = 'lanterndrivers.test';

/** The pages of the seed with the message of a route, and of a tour. */
const ROUTE_VI = '/vi/routes/hue-di-hoi-an';
const TOUR_EN = '/en/day-trips/hue-city-tour-3-sites';

/** Three engines run at once on the dev server: hydration, and the first load of the chooser, may take longer. */
const SLOW_START = 90_000;

interface Settings extends ContactSettings {
  holidayTheme: string;
  wechatQr: { key: string } | null;
}

const fab = (page: Page): Locator => page.locator('.ld-chatfab');
const chooser = (page: Page): Locator => page.locator('.ld-chooser');
const apps = (page: Page): Locator => chooser(page).locator('.ld-chooser__name');
const row = (page: Page, app: string): Locator =>
  chooser(page).getByRole('link', { name: new RegExp(`^${app} `) });
const wechatRow = (page: Page): Locator => chooser(page).locator('button.ld-chooser__row');
const qrCode = (page: Page): Locator => chooser(page).locator('.ld-qr img');
const headerChat = (page: Page): Locator =>
  page.getByRole('banner').getByRole('button', { name: 'Chat with us', exact: true });

/** Opens the chooser with a button of the page, and waits until it is there. */
async function open(page: Page, button: Locator): Promise<void> {
  await button.click();
  await expect(chooser(page)).toBeVisible({ timeout: SLOW_START });
}

/** Waits until the web shows the channels of the seed (NFR6 of PCAR-8), as contact.spec.ts does. */
async function waitForChannels({ request }: { request: APIRequestContext }): Promise<void> {
  await expect
    .poll(async () => (await htmlOf(request, '/en/contact')).html, {
      timeout: 90_000,
      intervals: [1_000, 5_000],
    })
    .toContain('https://wa.me/');
}

/** Runs a test in a browser of an engine, on a phone or a computer, with the chat apps answered here. */
async function inEngine(
  engine: Engine,
  { viewport, userAgent }: { viewport: typeof PHONE; userAgent?: string | undefined },
  { project }: TestInfo,
  run: (page: Page, context: BrowserContext) => Promise<void>,
): Promise<void> {
  const browser = await ENGINES[engine].launch();
  try {
    const { baseURL } = project.use;
    const context = await newEngineContext(browser, {
      viewport,
      ...(baseURL ? { baseURL } : {}),
      ...(userAgent ? { userAgent } : {}),
    });
    await stubChats(context);
    await run(await context.newPage(), context);
  } finally {
    await browser.close();
  }
}

/** Whether the focus is inside the chooser. */
const focusIsInside = (page: Page) =>
  chooser(page).evaluate((panel) => panel.contains(document.activeElement));

for (const engine of Object.keys(ENGINES) as Engine[]) {
  test.describe(`the app chooser in ${engine} @local`, () => {
    test.beforeEach(waitForChannels);
    test.describe.configure({ timeout: 300_000 });

    for (const on of DEVICES) {
      const isPhone = on.device === 'phone';

      test(`AC12 AC13 ${engine} on a ${on.device}: the floating button and the header open the chooser, which closes in every way and gives the focus back`, async ({}, testInfo) => {
        await inEngine(engine, on, testInfo, async (page) => {
          await openHydrated(page, '/en/contact', SLOW_START);
          await expect(chooser(page)).toHaveCount(0);

          await open(page, fab(page));
          await expect(apps(page)).toHaveText([...CHOOSER.en.apps]);
          await expect(page.getByRole('dialog', { name: 'Chat with us' })).toHaveAttribute(
            'aria-modal',
            String(isPhone),
          );
          await expect(chooser(page).getByRole('button', { name: 'Close' })).toBeFocused();

          // From 900 px a panel of 380 px, 16 px above the button; under it a sheet at the bottom, over a scrim.
          const scrim = page.locator('.ld-chooser__scrim');
          await expect
            .poll(async () => {
              const panel = await chooser(page).boundingBox();
              const button = await fab(page).boundingBox();
              if (!panel || !button) return null;
              const bottom = panel.y + panel.height;
              return isPhone
                ? { width: panel.width, bottom: Math.round(bottom) }
                : { width: panel.width, above: Math.round(button.y - bottom) };
            })
            .toEqual(isPhone ? { width: 390, bottom: PHONE.height } : { width: 380, above: 16 });
          await expect(scrim).toBeVisible({ visible: isPhone });

          await page.keyboard.press('Escape');
          await expect(chooser(page)).toHaveCount(0);
          await expect(fab(page)).toBeFocused();

          await open(page, headerChat(page));
          await chooser(page).getByRole('button', { name: 'Close' }).click();
          await expect(chooser(page)).toHaveCount(0);
          await expect(headerChat(page)).toBeFocused();

          if (isPhone) {
            await open(page, fab(page));
            await scrim.click({ position: { x: 20, y: 20 } });
          } else {
            await open(page, fab(page));
            await fab(page).click();
          }
          await expect(chooser(page)).toHaveCount(0);
          await expect(fab(page)).toBeFocused();
        });
      });

      test(`AC14 ${engine} on a ${on.device}: the apps open with the message of the language, of the route and of the tour, and LINE on a computer with the page of the account`, async ({}, testInfo) => {
        await inEngine(engine, on, testInfo, async (page) => {
          await openHydrated(page, '/ko/contact', SLOW_START);
          await open(page, fab(page));
          await clickChat(
            page,
            row(page, 'WhatsApp'),
            linkExample('WhatsApp with the message in ko').href,
          );
          await clickChat(
            page,
            row(page, 'Messenger'),
            linkExample('Messenger with the message in ko').href,
          );
          const line = linkExample(
            'LINE with the message in ko, and its page with a QR code for a computer',
          );
          await clickChat(page, row(page, 'LINE'), isPhone ? line.href : line.desktopHref);
          // Still there after the choice (USR-BOOK01.5).
          await expect(chooser(page)).toBeVisible();

          // The two pages have the contact bar in place of the floating button on a phone: the header opens there.
          const opener = isPhone
            ? page.locator('header button[aria-haspopup="dialog"]').first()
            : fab(page);
          const messageOf = async () =>
            new URL((await row(page, 'WhatsApp').getAttribute('href')) ?? '').searchParams.get(
              'text',
            );
          await openHydrated(page, ROUTE_VI, SLOW_START);
          await open(page, opener);
          // The message of a page comes with the hydration of its content, after that of the footer.
          await expect
            .poll(messageOf, { timeout: SLOW_START })
            .toBe(
              'Xin chào Lantern Drivers, tôi muốn đặt xe riêng.\n• Từ: Huế\n• Đến: Hội An\nPrivate car request: Hue → Hoi An.',
            );

          await openHydrated(page, TOUR_EN, SLOW_START);
          await open(page, opener);
          await expect
            .poll(messageOf, { timeout: SLOW_START })
            .toBe(
              "Hello Lantern Drivers, I'd like to book a private car.\n• Tour: Hue City Tour – 3 Sites",
            );
        });
      });

      test(`AC15 ${engine} on a ${on.device}: every button of WeChat opens the chooser at WeChat, and its code loads only then`, async ({
        request,
      }, testInfo) => {
        const settings = (await (
          await request.get(`${API_URL}/api/v1/site-settings`)
        ).json()) as Settings;
        const code = settings.wechatQr?.key ?? 'no code';
        await inEngine(engine, on, testInfo, async (page) => {
          const codes: string[] = [];
          page.on('request', (asked) => {
            if (asked.url().includes(code)) codes.push(asked.url());
          });
          await openHydrated(page, '/en/routes/hue-to-hoi-an', SLOW_START);
          const places = [
            page.getByRole('contentinfo'),
            page.locator('.ld-cta'),
            ...(isPhone ? [page.getByRole('navigation', { name: 'Contact', exact: true })] : []),
          ];
          for (const place of places) {
            await open(page, place.getByRole('button', { name: 'WeChat' }));
            await expect(wechatRow(page)).toBeFocused();
            await expect(wechatRow(page)).toHaveAttribute('aria-expanded', 'true');
            await expect(
              chooser(page).getByText(WECHAT_ID, { exact: true }).last(),
            ).toBeInViewport();
            await expect(chooser(page).getByRole('button', { name: 'Copy ID' })).toBeInViewport();
            await page.keyboard.press('Escape');
            await expect(place.getByRole('button', { name: 'WeChat' })).toBeFocused();
          }

          await openHydrated(page, '/en/about', SLOW_START);
          codes.length = 0;
          await open(page, fab(page));
          await expect(wechatRow(page)).toHaveAttribute('aria-expanded', 'false');
          expect(codes).toEqual([]);
          await wechatRow(page).click();
          await expect(chooser(page).getByText('In WeChat: tap +, then Scan')).toBeVisible();
          await expect
            .poll(
              () => qrCode(page).evaluate((image: HTMLImageElement) => image.naturalWidth),
              // The dev server makes each size of an image on its first request.
              { timeout: SLOW_START },
            )
            .toBeGreaterThan(0);
          expect(codes).toHaveLength(1);
        });
      });

      test(`AC16 ${engine} on a ${on.device}: the floating button hides while the button of the WhatsApp form is on the screen, and comes back past it`, async ({}, testInfo) => {
        await inEngine(engine, on, testInfo, async (page) => {
          // On a phone the page of a tour has the contact bar, and never the floating button.
          const paths = ['/en', '/en/hourly-car-hire', ...(isPhone ? [] : [TOUR_EN])];
          for (const path of paths) {
            await page.setViewportSize(on.viewport);
            await openHydrated(page, path, SLOW_START);
            const submit = page.getByRole('main').locator('form button[type="submit"]');
            await expect(submit).toHaveCount(1, { timeout: SLOW_START });

            await submit.scrollIntoViewIfNeeded();
            await expect(fab(page), path).toBeHidden();

            // A computer shows the form of the home page at the end of the page too, unless its window is low. The form is
            // off the screen at the end of the page, or at its start.
            await page.setViewportSize({ width: on.viewport.width, height: 480 });
            await submit.evaluate((button) => {
              window.scrollTo(0, document.documentElement.scrollHeight);
              if (button.getBoundingClientRect().bottom > 0) window.scrollTo(0, 0);
            });
            await expect(submit, path).not.toBeInViewport();
            await expect(fab(page), path).toBeVisible();
          }
        });
      });
    }

    test(`AC13 ${engine}: on a phone the sheet keeps Tab inside, and the page behind it neither scrolls nor answers`, async ({}, testInfo) => {
      await inEngine(engine, DEVICES[0], testInfo, async (page) => {
        await openHydrated(page, '/en/contact', SLOW_START);
        await open(page, fab(page));
        const from = await page.evaluate(() => window.scrollY);

        // More steps than the chooser has controls, both ways.
        for (const key of ['Tab', 'Shift+Tab']) {
          for (let step = 0; step < 10; step += 1) {
            await page.keyboard.press(key);
            expect(await focusIsInside(page), `${key} ${step}`).toBe(true);
          }
        }
        await page.mouse.move(PHONE.width / 2, 60);
        await page.mouse.wheel(0, 400);
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => window.scrollY)).toBe(from);
        await expect(page.locator('main')).toHaveAttribute('inert', '');

        await page.keyboard.press('Escape');
        await expect(page.locator('main')).not.toHaveAttribute('inert');
        await page.mouse.wheel(0, 400);
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(from);
      });
    });

    test(`AC12 AC13 ${engine}: "Chat with us" of the mobile menu closes the menu, and "Open menu" takes the focus back`, async ({}, testInfo) => {
      await inEngine(engine, DEVICES[0], testInfo, async (page) => {
        await openHydrated(page, '/en/contact', SLOW_START);
        const openMenu = page.getByRole('button', { name: 'Open menu' });
        await openMenu.click();
        const menu = page.getByRole('dialog', { name: 'Menu' });
        await open(page, menu.getByRole('button', { name: 'Chat with us' }));

        await expect(menu).toBeHidden();
        await expect(chooser(page).getByRole('button', { name: 'Close' })).toBeFocused();

        await page.keyboard.press('Escape');
        await expect(openMenu).toBeFocused();
      });
    });

    test(`AC16 ${engine}: under 900 px a route and a tour have the contact bar and no floating button, and from 900 px the other way round`, async ({}, testInfo) => {
      await inEngine(engine, DEVICES[0], testInfo, async (page) => {
        for (const path of ['/en/routes/hue-to-hoi-an', TOUR_EN]) {
          await page.setViewportSize(PHONE);
          await openHydrated(page, path, SLOW_START);
          const bar = page.getByRole('navigation', { name: 'Contact', exact: true });
          await expect(bar, path).toBeVisible();
          await expect(fab(page), path).toBeHidden();

          await page.setViewportSize(DESKTOP);
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await expect(bar, path).toBeHidden();
          await expect(fab(page), path).toBeVisible();
        }
      });
    });
  });
}

test.describe('the app chooser on the seed @local', () => {
  test.beforeEach(waitForChannels);
  test.describe.configure({ timeout: 240_000 });

  test('AC12 every language has its own order, the first app suggested, and the name of each row', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    for (const locale of LOCALES) {
      await openHydrated(page, `/${locale}/contact`, SLOW_START);
      await open(page, fab(page));

      const { title, apps: names } = CHOOSER[locale];
      await expect(page.getByRole('dialog', { name: title, exact: true })).toBeVisible();
      await expect(apps(page), locale).toHaveText([...names]);
      await expect(chooser(page).locator('.ld-chooser__row--suggested'), locale).toContainText(
        names[0],
      );
    }
    expect(errors).toEqual([]);
  });

  test('AC12 the 404 page has the floating button and its chooser', async ({ page }) => {
    const response = await page.goto('/en/khong-co');
    expect(response?.status()).toBe(404);

    await expect(page.locator('button.ld-chatfab')).toBeVisible({ timeout: SLOW_START });
    await open(page, fab(page));
    await expect(apps(page)).toHaveText([...CHOOSER.en.apps]);
  });

  test('AC13 from 900 px the page stays free, and a click on it closes the chooser', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openHydrated(page, '/en/contact', SLOW_START);
    await open(page, fab(page));

    await page.mouse.move(300, 500);
    await page.mouse.wheel(0, 300);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(chooser(page)).toBeVisible();

    const from = await page.evaluate(() => window.scrollY);
    await page.mouse.click(60, 500);
    await expect(chooser(page)).toHaveCount(0);
    await expect(fab(page)).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(from);
  });

  test('AC15 "Copy ID" puts the ID in the clipboard and says so, aloud too', async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await openHydrated(page, '/en/contact', SLOW_START);
    await open(page, page.getByRole('contentinfo').getByRole('button', { name: 'WeChat' }));

    await chooser(page).getByRole('button', { name: 'Copy ID' }).click();

    await expect(chooser(page).getByRole('button', { name: 'Copied' })).toBeVisible();
    await expect(chooser(page).getByRole('status')).toHaveText('ID copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(WECHAT_ID);
  });

  test('AC15 the ID stays when the code does not load, with no word about scanning', async ({
    page,
  }) => {
    await page.route('**/_next/image**', (route) => route.abort());
    await openHydrated(page, '/en/contact', SLOW_START);
    await open(page, page.getByRole('contentinfo').getByRole('button', { name: 'WeChat' }));

    await expect(qrCode(page)).toHaveCount(0);
    await expect(chooser(page).getByRole('button', { name: 'Copy ID' })).toBeVisible();
    await expect(chooser(page)).not.toContainText(/scan/i);
  });

  test('AC17 the app chosen sends generate_lead with the place of the button that opened the chooser, and opening it sends nothing', async ({
    page,
  }) => {
    await stubChats(page.context());
    await page.setViewportSize(DESKTOP);
    await openHydrated(page, '/en/contact', SLOW_START);

    await open(page, fab(page));
    await page.keyboard.press('Escape');
    expect(await leadsOf(page)).toEqual([]);

    await open(page, fab(page));
    await clickChat(page, row(page, 'WhatsApp'));
    await page.keyboard.press('Escape');
    await open(page, headerChat(page));
    await clickChat(page, row(page, 'Zalo'));
    await wechatRow(page).click();
    await chooser(page).getByRole('button', { name: 'Copy ID' }).click();
    await page.keyboard.press('Escape');
    await open(page, page.getByRole('contentinfo').getByRole('button', { name: 'WeChat' }));
    await page.keyboard.press('Escape');

    await page.setViewportSize(PHONE);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await open(
      page,
      page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Chat with us' }),
    );
    await clickChat(page, row(page, 'Messenger'));

    // Two codes and nothing else: no number, no name and no message (NFR10).
    expect(await leadsOf(page)).toEqual([
      { lead_source: 'whatsapp', lead_location: 'floating_button' },
      { lead_source: 'zalo', lead_location: 'header' },
      { lead_source: 'wechat', lead_location: 'header' },
      { lead_source: 'wechat', lead_location: 'footer' },
      { lead_source: 'messenger', lead_location: 'mobile_menu' },
    ]);
  });

  test('NFR17 at 320 px, with WeChat open, the chooser does not scroll sideways, and every app comes into view', async ({
    page,
  }) => {
    await page.setViewportSize(NARROWEST);
    for (const locale of LOCALES) {
      await openHydrated(page, `/${locale}/contact`, SLOW_START);
      await open(page, page.getByRole('contentinfo').getByRole('button', { name: 'WeChat' }));

      expect(
        await chooser(page).evaluate((panel) => panel.scrollWidth - panel.clientWidth),
        locale,
      ).toBeLessThanOrEqual(0);
      expect(await cutTexts(page, '.ld-chooser'), locale).toEqual([]);
      const rows = chooser(page).locator('.ld-chooser__row');
      for (const each of await rows.all()) {
        await each.focus();
        await expect(each, locale).toBeInViewport({ ratio: 0.99 });
      }
    }
  });

  for (const viewport of [PHONE, DESKTOP]) {
    test(`NFR17 at ${viewport.width} px, no control of the page is wholly behind the floating button when it has the focus`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openHydrated(page, '/en/contact', SLOW_START);

      const behind = new Set<string>();
      for (let step = 0; step < 80; step += 1) {
        await page.keyboard.press('Tab');
        const state = await page.evaluate(() => {
          const element = document.activeElement;
          const button = document.querySelector('.ld-chatfab');
          if (!element || element === document.body || !button) return { done: true, hidden: '' };
          if (element === button) return { done: true, hidden: '' };
          const a = element.getBoundingClientRect();
          const b = button.getBoundingClientRect();
          const covered =
            a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
          return { done: false, hidden: covered ? (element.textContent ?? '') : '' };
        });
        if (state.hidden !== '') behind.add(state.hidden);
        if (state.done) break;
      }
      expect([...behind]).toEqual([]);
    });
  }

  test('AC12 the floating button never lies on the last rows of the footer', async ({ page }) => {
    // French has the longest word on the button; from 1500 px the button lies beside the row.
    for (const width of [320, 390, 768, 899, 900, 1024, 1280, 1440, 1499, 1500, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await openHydrated(page, '/fr/contact', SLOW_START);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

      const covered = await page.evaluate(() => {
        const button = document.querySelector('.ld-chatfab')?.getBoundingClientRect();
        if (!button) return ['no floating button'];
        const controls = document.querySelectorAll('footer a, footer button, footer p');
        return [...controls].flatMap((control) => {
          const box = control.getBoundingClientRect();
          const apart =
            box.right <= button.left ||
            box.left >= button.right ||
            box.bottom <= button.top ||
            box.top >= button.bottom;
          return apart || box.width === 0 ? [] : [control.textContent];
        });
      });
      expect(covered, `${width} px`).toEqual([]);
    }
  });
});

test.describe('the app chooser with no JavaScript @local', () => {
  test.beforeEach(waitForChannels);
  test.use({ javaScriptEnabled: false });

  test('NFR16 every button that opens it is a link to the Contact page, in the language of the page', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.goto('/ko/routes/hue-to-hoi-an');

    await expect(fab(page)).toHaveAttribute('href', '/ko/contact');
    await expect(
      page.getByRole('banner').getByRole('link', { name: '채팅 상담', exact: true }),
    ).toHaveAttribute('href', '/ko/contact');
    const wechat = page.locator('a').filter({ hasText: /^WeChat$/ });
    // The prices, the call to action, the contact bar and the footer.
    expect(await wechat.count()).toBeGreaterThanOrEqual(3);
    for (const link of await wechat.all())
      await expect(link).toHaveAttribute('href', '/ko/contact');

    await page.setViewportSize(DESKTOP);
    await fab(page).click();
    await expect(page).toHaveURL(/\/ko\/contact$/);
  });
});

// A web of its own on a stub api, whose settings are those of the seed but for what each test changes: the steps below
// run in order on the same server, a production build. The stub passes every other request on to the api this machine
// starts.
const PORTS = STUB_SITE_PORTS.chatChooser;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** What only the script of the chooser has: its scrim. */
const CHOOSER_MARK = 'ld-chooser__scrim';

test.describe('the app chooser on chosen settings @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 600_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;
  let seed: Settings | undefined;

  function seedOf(): Settings {
    if (!seed) throw new Error('the settings of the seed are not read yet');
    return seed;
  }

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const response = await fetch(`${API_URL}/api/v1/site-settings`);
    expect(response.status).toBe(200);
    seed = (await response.json()) as Settings;
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api, API_URL);
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS, {
      SITE_INDEXING: 'true',
      GA4_MEASUREMENT_ID: 'G-TEST000000',
    });
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** Gives the web other settings, as the api does after a save, and waits until the home page has `mark`. */
  async function giveSettings(
    request: APIRequestContext,
    changes: Partial<Settings>,
    mark: (html: string) => boolean,
  ): Promise<void> {
    api?.setMode({ kind: 'answer', body: { ...seedOf(), ...changes } });
    const webhook = await request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: ['brand', 'holiday-theme'] },
    });
    expect(webhook.status()).toBe(200);
    await expect
      .poll(async () => mark((await htmlOf(request, `${WEB_URL}/en`)).html), {
        timeout: 30_000,
        intervals: [500],
      })
      .toBe(true);
  }

  test('AC12 with no channel there is no floating button and no "Chat with us"', async ({
    page,
    request,
  }) => {
    await giveSettings(request, { contactChannels: {} }, (html) => !html.includes('wa.me'));
    for (const viewport of [PHONE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await openHydrated(page, `${WEB_URL}/en`);

      await expect(fab(page)).toHaveCount(0);
      expect(await page.getByRole('banner').innerText()).not.toContain('Chat with us');
      await expect(page.getByRole('banner').locator('[aria-label="Chat with us"]')).toHaveCount(0);
    }
  });

  test('AC12 a channel that is off is not in the chooser, and the first one left is suggested', async ({
    page,
    request,
  }) => {
    await giveSettings(
      request,
      { contactChannels: { line: 'lantern', phone: '15555550102', whatsapp: 'not a number' } },
      (html) => html.includes('line.me'),
    );
    await openHydrated(page, `${WEB_URL}/en/contact`);
    await open(page, fab(page));

    await expect(apps(page)).toHaveText(['LINE', 'Call']);
    await expect(chooser(page).getByText('Other apps')).toBeVisible();
    expect((await htmlOf(request, `${WEB_URL}/en`)).html).not.toContain('not a number');
  });

  test('AC12 with one channel, the phone, "Chat with us" still opens the chooser, with no "Other apps"', async ({
    page,
    request,
  }) => {
    await giveSettings(
      request,
      { contactChannels: { phone: '15555550102' } },
      (html) => html.includes('tel:') && !html.includes('line.me'),
    );
    await page.setViewportSize(DESKTOP);
    await openHydrated(page, `${WEB_URL}/en/contact`);
    await open(page, headerChat(page));

    await expect(apps(page)).toHaveText(['Call']);
    await expect(chooser(page).getByText('Other apps')).toHaveCount(0);
  });

  test('AC15 with no code, WeChat has the ID to copy and says nothing about scanning', async ({
    page,
    request,
  }) => {
    await giveSettings(request, { wechatQr: null }, (html) => html.includes('wa.me'));
    await openHydrated(page, `${WEB_URL}/en`);
    await open(page, page.getByRole('contentinfo').getByRole('button', { name: 'WeChat' }));

    await expect(chooser(page).getByText(/Search the ID in WeChat\.$/)).toBeVisible();
    await expect(chooser(page).getByRole('button', { name: 'Copy ID' })).toBeVisible();
    await expect(qrCode(page)).toHaveCount(0);
    await expect(chooser(page)).not.toContainText(/scan/i);
  });

  for (const holidayTheme of ['default', 'christmas'] as const) {
    test(`AC27 axe finds no violation in the chooser, ${holidayTheme} theme, light and dark, on a phone and a desktop`, async ({
      page,
      request,
    }) => {
      await giveSettings(request, { holidayTheme }, (html) =>
        html.includes(`data-holiday="${holidayTheme}"`),
      );
      for (const colorScheme of ['light', 'dark'] as const) {
        // With less motion the chooser is there at once, so axe reads its colours at rest.
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        for (const viewport of [PHONE, DESKTOP]) {
          await page.setViewportSize(viewport);
          await openHydrated(page, `${WEB_URL}/en/about`);
          await expect(page.locator('html')).toHaveAttribute('data-mode', colorScheme);
          const at = `${colorScheme} at ${viewport.width} px`;
          await expect(fab(page)).toBeVisible();
          expect((await scanWcag(page)).violations, `closed, ${at}`).toEqual([]);

          await open(page, fab(page));
          await wechatRow(page).click();
          expect((await scanWcag(page)).violations, `open, ${at}`).toEqual([]);
        }
      }
    });
  }

  test('AC27 at 390 px in every language, nothing of the chooser scrolls sideways or is cut, and its touch targets are 44 px at least', async ({
    page,
    request,
  }) => {
    await giveSettings(request, {}, (html) => html.includes('data-holiday="default"'));
    await page.setViewportSize(PHONE);
    for (const locale of LOCALES) {
      await openHydrated(page, `${WEB_URL}/${locale}/contact`);
      await expect(fab(page)).toBeVisible();
      expect(await smallTargets(page), `${locale}, closed`).toEqual([]);
      await open(page, fab(page));
      await wechatRow(page).click();

      expect(
        await chooser(page).evaluate((panel) => panel.scrollWidth - panel.clientWidth),
        locale,
      ).toBeLessThanOrEqual(0);
      expect(await cutTexts(page, '.ld-chooser'), locale).toEqual([]);
      // The page behind the sheet is inert, so these are the controls of the chooser.
      expect(await smallTargets(page), locale).toEqual([]);
    }
  });

  test('NFR1 the script of the chooser comes after the load of the page, which has the button from the server and does not open it', async ({
    page,
    request,
  }) => {
    await giveSettings(request, {}, (html) => html.includes('class="ld-chatfab"'));
    const { html } = await htmlOf(request, `${WEB_URL}/en/contact`);
    expect(html).toContain('class="ld-chatfab" href="/en/contact"');
    expect(html).not.toContain('role="dialog"');

    const order: string[] = [];
    page.on('load', () => order.push('load'));
    page.on('response', (response) => {
      if (!response.url().includes('/_next/static/chunks/')) return;
      void response
        .text()
        .then((script) => script.includes(CHOOSER_MARK) && response.url().includes('.js'))
        .then((isChooser) => {
          if (isChooser) order.push('chooser');
        });
    });
    await page.goto(`${WEB_URL}/en/contact`);
    await expect.poll(() => order, { timeout: 15_000 }).toEqual(['load', 'chooser']);
    await expect(chooser(page)).toHaveCount(0);
  });

  test('NFR16 with the script of the chooser blocked, the buttons go to the Contact page', async ({
    page,
    request,
  }) => {
    await giveSettings(request, {}, (html) => html.includes('class="ld-chatfab"'));
    await page.route('**/_next/static/chunks/*.js', async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      if (body.includes(CHOOSER_MARK)) await route.abort();
      else await route.fulfill({ response, body });
    });

    for (const button of [
      fab(page),
      headerChat(page),
      page.getByRole('contentinfo').getByRole('button', { name: 'WeChat' }),
    ]) {
      await page.setViewportSize(DESKTOP);
      await openHydrated(page, `${WEB_URL}/en/about`);
      await button.click();
      await expect(page).toHaveURL(`${WEB_URL}/en/contact`);
    }
    // The last page may still be asking for scripts when the test ends.
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
});
