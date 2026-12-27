import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import {
  type APIRequestContext,
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
} from '@playwright/test';

import { scanWcag } from './support/axe';
import { channelButtonsOf, clickChat, leadsOf, openHydrated, stubChats } from './support/chats';
import { type ContactSettings, linkExample } from './support/contact';
import { collectErrors, type Engine, ENGINES, newEngineContext } from './support/engines';
import { test } from './support/fixtures';
import {
  graphOf,
  headingsOf,
  headOf,
  htmlOf,
  linksOf,
  metaContents,
  nodeOf,
  originOf,
  sitemapUrlsOf,
  titlesOf,
} from './support/html';
import { cutTexts, keyboardPass, readMessages, smallTargets } from './support/page-checks';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-152 (Story PCAR-159): the Contact page (USR-INFO02), and the message written in advance in the chat buttons
// of every page (USR-HOME01.15, USR-ROUT02.19 and .21, USR-TRIP02.23). The part of each criterion this Story builds:
// - AC10: the cards of the seven channels, the QR code and "Copy ID" of WeChat, the address, the hours and the email;
//   what the admin has not given is not there.
// - AC11: nothing of Google Maps with the page; the map loads once the visitor scrolls to it, or on "Show map"; "Open in
//   Google Maps" works with the frame blocked.
// - AC14: the message of the page in WhatsApp, Messenger and LINE, in the three engines; LINE on a computer.
// - AC16: the contact bar of a route page and of a tour page, WeChat in it, in the order of the language.
// - AC17: generate_lead of a card and of "Copy ID", with no message in it.
// - AC27: axe in the light, the dark and the Christmas theme; at 390 px in the six languages.
// - AC28: the title, meta description, canonical, hreflang, Open Graph, JSON-LD and sitemap of the SEO section.
// AC4, the link of the footer to this page, is in info-pages.spec.ts. NFR4: 200 while the api does not answer.
//
// Tagged @local: they read the contact settings of the seed of the api, or an api with chosen settings.
// support/google.ts answers Google here, support/chats.ts the chat apps, and `stubMaps` the map.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
type Locale = (typeof LOCALES)[number];
/** The language tag of a locale, in `<html lang>` and in hreflang. */
const tagOf = (locale: Locale) => (locale === 'zh' ? 'zh-Hans' : locale);

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** The strings of USR-INFO02 in the SEO section of the SPEC, word for word. */
const SEO = {
  en: {
    title: 'Contact our drivers in Da Nang and Hoi An',
    description:
      'Contact a private driver in Da Nang, Hoi An or Hue. Chat on the app you already use, send your date, pickup place and group size, and get a fixed price per car.',
    h1: 'Contact our private drivers',
    lead: 'Message our drivers in Da Nang, Hoi An and Hue on the app you use, or call. Send your date, pickup place and number of passengers, and we reply with a fixed price for the car.',
    leadNoPhone:
      'Message our drivers in Da Nang, Hoi An and Hue on the app you use. Send your date, pickup place and number of passengers, and we reply with a fixed price for the car.',
    home: 'Home',
    name: 'Contact',
  },
  vi: {
    title: 'Liên hệ đặt xe riêng ở Đà Nẵng, Hội An',
    description:
      'Liên hệ đặt xe riêng có tài xế ở Đà Nẵng, Hội An và Huế. Nhắn trên ứng dụng bạn đang dùng, gửi ngày đi, nơi đón và số khách để nhận giá cố định cho cả xe.',
    h1: 'Liên hệ đặt xe riêng',
    lead: 'Nhắn cho tài xế của chúng tôi ở Đà Nẵng, Hội An và Huế trên app bạn dùng, hoặc gọi. Gửi ngày, nơi đón và số khách, chúng tôi trả lời giá cố định cho cả xe.',
    leadNoPhone:
      'Nhắn cho tài xế của chúng tôi ở Đà Nẵng, Hội An và Huế trên app bạn dùng. Gửi ngày, nơi đón và số khách, chúng tôi trả lời giá cố định cho cả xe.',
    home: 'Trang chủ',
    name: 'Liên hệ',
  },
} as const;

/** What the seed of the api gives the page (R__seed_dev_contact_channels.sql). */
const SEED = {
  wechat: 'lanterndrivers.test',
  address: 'Hoàng thành Huế (Đại Nội), đường 23 Tháng 8, Huế, Việt Nam',
  email: 'hello@lanterndrivers.test',
};
const WHATSAPP_NUMBER = '15555550100';

/** The hours of the seed, in each language, in 24 hours with the clock of Vietnam. */
const HOURS: Record<Locale, string> = {
  en: 'Every day, 06:00–22:00 (GMT+7)',
  vi: 'Hằng ngày, 06:00–22:00 (GMT+7)',
  ko: '매일 06:00–22:00 (GMT+7)',
  zh: '每天 06:00–22:00（GMT+7）',
  ja: '毎日 06:00–22:00（GMT+7）',
  fr: 'Tous les jours, 06:00–22:00 (GMT+7)',
};

/** The settings of the api, with what this page adds to those of support/contact.ts. */
interface Settings extends ContactSettings {
  holidayTheme: string;
  wechatQr: unknown;
  contactInfo: {
    address: string | null;
    mapEmbedUrl: string | null;
    replyHours: { from: string; to: string } | null;
    email: string | null;
  };
}

/** Answers the map here with a page of its own, and returns the URLs the page asks of Google Maps, in order. */
async function stubMaps(context: BrowserContext): Promise<string[]> {
  const asked: string[] = [];
  await context.route(
    (url) => url.hostname.endsWith('google.com') && url.pathname.startsWith('/maps'),
    (route) => {
      asked.push(route.request().url());
      return route.fulfill({ contentType: 'text/html', body: '<title>Map</title><p>Map</p>' });
    },
  );
  return asked;
}

const main = (page: Page) => page.getByRole('main');
/** The frame of the map, by the name a screen reader says. */
const mapFrame = (page: Page) => main(page).locator('iframe[title="Map of our office"]');
/** The cards of the channels: the list of the section of the apps. */
const cards = (page: Page): Locator =>
  main(page).getByRole('region', { name: 'Chat apps and phone' }).getByRole('listitem');
const contactBar = (page: Page, name: string): Locator =>
  page.getByRole('navigation', { name, exact: true });

const scrollsSideways = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );

/**
 * Waits until the web shows the channels of the seed: it may ask before the api is up, and then shows its defaults, with
 * no channel, for 60 seconds at most (NFR6 of PCAR-8).
 */
async function waitForChannels({ request }: { request: APIRequestContext }): Promise<void> {
  await expect
    .poll(async () => (await htmlOf(request, '/en/contact')).html, {
      timeout: 90_000,
      intervals: [1_000, 5_000],
    })
    .toContain(`https://wa.me/${WHATSAPP_NUMBER}`);
}

test.describe('the Contact page on the seed @local', () => {
  test.beforeEach(waitForChannels);
  // The dev server compiles each page on its first request.
  test.describe.configure({ timeout: 180_000 });

  test('AC10 a card for each channel, in the order of the design, with its number or ID and its link', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openHydrated(page, '/en/contact');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SEO.en.h1);
    await expect(main(page).getByText(SEO.en.lead)).toBeVisible();
    const links = cards(page).getByRole('link');
    await expect(links).toHaveText([
      'WhatsApp +15555550100',
      'Zalo +15555550101',
      `Messenger m.me/${SEED.wechat}`,
      `KakaoTalk ${SEED.wechat}`,
      `LINE @${SEED.wechat}`,
      'Call us +15555550102',
    ]);
    expect(await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))).toEqual([
      linkExample('WhatsApp with the message in en').href,
      'https://zalo.me/15555550101',
      linkExample('Messenger with the message in en').href,
      linkExample('KakaoTalk takes no message').href,
      linkExample('LINE with the message in en, and its page with a QR code for a computer').href,
      'tel:+15555550102',
    ]);
    // The last card is WeChat, which has no link: its app opens no chat from one.
    await expect(cards(page)).toHaveCount(7);
    await expect(cards(page).last()).toContainText('WeChat');
    expect(errors).toEqual([]);
  });

  test('AC10 a card opens its app in a new tab, with the message where the app takes one', async ({
    page,
  }) => {
    await stubChats(page.context());
    await openHydrated(page, '/en/contact');
    const links = cards(page).getByRole('link');

    await clickChat(page, links.filter({ hasText: 'WhatsApp' }));
    await clickChat(page, links.filter({ hasText: 'Zalo' }));
    await clickChat(page, links.filter({ hasText: 'KakaoTalk' }));
  });

  test('AC10 the card of WeChat shows the whole QR code, and "Copy ID" puts the ID in the clipboard and says so, aloud too', async ({
    page,
  }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await openHydrated(page, '/en/contact');
    const card = cards(page).last();

    const code = card.getByRole('img', { name: 'WeChat QR code' });
    await code.scrollIntoViewIfNeeded();
    await expect(code).toBeVisible();
    await expect
      .poll(
        () => code.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth),
        {
          // The dev server makes each size of an image on its first request.
          timeout: 30_000,
        },
      )
      .toBeGreaterThan(0);
    // Not cut: its box has the shape of the image.
    const { box, image } = await code.evaluate((element: HTMLImageElement) => ({
      box: element.clientWidth / element.clientHeight,
      image: Number(element.getAttribute('width')) / Number(element.getAttribute('height')),
    }));
    expect(box).toBeCloseTo(image, 1);

    await expect(card.getByText(SEED.wechat, { exact: true })).toBeVisible();
    await card.getByRole('button', { name: 'Copy ID' }).click();
    await expect(card.getByRole('button')).toHaveText('Copied');
    await expect(card.getByRole('status')).toHaveText('ID copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(SEED.wechat);
  });

  test('AC10 every language has the address word for word, the hours in its words with GMT+7, and the email as a mailto link', async ({
    page,
  }) => {
    for (const locale of LOCALES) {
      await page.goto(`/${locale}/contact`);

      await expect(main(page).getByText(SEED.address, { exact: true }), locale).toBeVisible();
      await expect(main(page).getByText(HOURS[locale], { exact: true }), locale).toBeVisible();
      await expect(
        main(page).getByRole('link', { name: SEED.email, exact: true }),
        locale,
      ).toHaveAttribute('href', `mailto:${SEED.email}`);
    }
  });

  for (const viewport of [PHONE, DESKTOP]) {
    test(`AC11 at ${viewport.width} px, nothing of Google Maps loads with the page; the map loads once the visitor scrolls to it, in the place kept for it`, async ({
      page,
      request,
    }) => {
      const settings = (await (
        await request.get(`${API_URL}/api/v1/site-settings`)
      ).json()) as Settings;
      const asked = await stubMaps(page.context());
      await page.setViewportSize(viewport);
      await openHydrated(page, '/en/contact');

      const button = main(page).getByRole('button', { name: 'Show map' });
      // The place of the map shows on the first screen of the desktop: the visitor has not scrolled yet.
      await page.waitForTimeout(1_500);
      expect(asked).toEqual([]);
      await expect(mapFrame(page)).toHaveCount(0);
      const place = await button.locator('..').evaluate((element) => ({
        top: Math.round(element.getBoundingClientRect().top + window.scrollY),
        height: element.getBoundingClientRect().height,
        ratio: element.clientWidth / element.clientHeight,
      }));
      expect(place.ratio).toBeCloseTo(4 / 3, 1);

      await button.scrollIntoViewIfNeeded();
      await page.mouse.move(viewport.width / 2, viewport.height / 2);
      await page.mouse.wheel(0, 60);

      await expect(mapFrame(page)).toBeVisible();
      await expect(mapFrame(page)).toHaveAttribute('src', settings.contactInfo.mapEmbedUrl ?? '');
      expect(asked).toEqual([settings.contactInfo.mapEmbedUrl]);
      const frame = await mapFrame(page)
        .locator('..')
        .evaluate((element) => ({
          top: Math.round(element.getBoundingClientRect().top + window.scrollY),
          height: element.getBoundingClientRect().height,
        }));
      expect(frame).toEqual({ top: place.top, height: place.height });
    });
  }

  test('AC11 "Show map" loads the map with no scroll and gives it the focus', async ({ page }) => {
    const asked = await stubMaps(page.context());
    await page.setViewportSize(DESKTOP);
    await openHydrated(page, '/en/contact');

    await main(page).getByRole('button', { name: 'Show map' }).focus();
    await page.keyboard.press('Enter');

    await expect(mapFrame(page)).toBeVisible();
    await expect(mapFrame(page)).toBeFocused();
    expect(asked).toHaveLength(1);
  });

  test('AC11 "Open in Google Maps" is in the HTML of the server and opens the address in a new tab, with the frame blocked too', async ({
    page,
    request,
  }) => {
    const { html } = await htmlOf(request, '/en/contact');
    expect(html).toContain(`query=${encodeURIComponent(SEED.address)}`);

    await page
      .context()
      .route('https://www.google.com/maps/embed**', (route) => route.abort('blockedbyclient'));
    await page
      .context()
      .route('https://www.google.com/maps/search/**', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<title>Google Maps</title>' }),
      );
    await openHydrated(page, '/en/contact');
    await main(page).getByRole('button', { name: 'Show map' }).click();

    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      main(page).getByRole('link', { name: 'Open in Google Maps' }).click(),
    ]);
    const url = new URL(popup.url());
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/search/');
    expect(url.searchParams.get('query')).toBe(SEED.address);
  });

  test('AC14 the footer, the call to action and the empty chat of a page without a route carry the Korean message', async ({
    page,
  }) => {
    await page.goto('/ko/contact');
    const { href } = linkExample('WhatsApp with the message in ko');

    // The card, the call to action and the footer: the header opens the app chooser (AC12).
    const links = page.locator('a[href^="https://wa.me/"]');
    expect(
      new Set(await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))),
    ).toEqual(new Set([href]));
    expect(await links.count()).toBeGreaterThanOrEqual(3);
  });

  test('AC14 the page of a tour in English carries the message and the tour, and no line for the owner', async ({
    page,
  }) => {
    await page.goto('/en/day-trips/hue-city-tour-3-sites');

    const cta = page.getByRole('region', { name: 'Ready to book? Message us.', exact: true });
    const href = await cta.getByRole('link', { name: 'WhatsApp' }).getAttribute('href');
    expect(new URL(href ?? '').searchParams.get('text')).toBe(
      "Hello Lantern Drivers, I'd like to book a private car.\n• Tour: Hue City Tour – 3 Sites",
    );
  });

  test('AC17 a card sends generate_lead with its app and contact_channels, "Copy ID" sends that of WeChat, and none holds the message', async ({
    page,
  }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await stubChats(page.context());
    await openHydrated(page, '/en/contact');

    await clickChat(page, cards(page).getByRole('link').filter({ hasText: 'WhatsApp' }));
    await cards(page).last().getByRole('button', { name: 'Copy ID' }).click();
    const cta = main(page).getByRole('region', { name: 'Ready when you are' });
    await clickChat(page, cta.getByRole('link', { name: 'Messenger' }));

    await expect
      .poll(() => leadsOf(page))
      .toEqual([
        { lead_source: 'whatsapp', lead_location: 'contact_channels' },
        { lead_source: 'wechat', lead_location: 'contact_channels' },
        { lead_source: 'messenger', lead_location: 'contact_cta' },
      ]);
  });

  test('AC17 WeChat of the footer opens the app chooser on the page the guest reads, and sends one generate_lead with footer', async ({
    page,
  }) => {
    await openHydrated(page, '/ko');

    await page.getByRole('contentinfo').getByRole('button', { name: 'WeChat' }).click();

    const chooser = page.getByRole('dialog', { name: '채팅 문의', exact: true });
    await expect(chooser.getByRole('button', { name: 'WeChat' })).toHaveAttribute(
      'aria-expanded',
      'true',
      { timeout: 30_000 },
    );
    await expect(page).toHaveURL(/\/ko$/);
    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'wechat', lead_location: 'footer' }]);
  });
});

test.describe('the Contact page with no JavaScript @local', () => {
  test.beforeEach(waitForChannels);
  test.use({ javaScriptEnabled: false });
  test.describe.configure({ timeout: 180_000 });

  test('AC10 with no JavaScript, the page has every card, the ID of WeChat and the way to Google Maps, and no dead button', async ({
    page,
  }) => {
    await page.goto('/en/contact');

    await expect(cards(page).getByRole('link')).toHaveCount(6);
    await expect(cards(page).last().getByText(SEED.wechat, { exact: true })).toBeVisible();
    await expect(main(page).getByRole('link', { name: 'Open in Google Maps' })).toBeVisible();
    await expect(main(page).getByRole('button')).toHaveCount(0);
  });
});

/** Three engines run at once on the dev server: hydration may take longer than in the other tests. */
const HYDRATION_TIMEOUT = 90_000;

/** The bar at the bottom of a phone, in the order of the languages: the first app is the one most guests there use. */
const BARS = [
  {
    path: '/en/routes/hue-to-hoi-an',
    bar: 'Contact',
    names: ['WhatsApp', 'Messenger', 'KakaoTalk', 'LINE', 'WeChat', 'Zalo', 'Call'],
  },
  {
    path: '/ko/routes/hue-to-hoi-an',
    bar: '연락하기',
    names: ['KakaoTalk', 'WhatsApp', 'LINE', 'Messenger', 'WeChat', 'Zalo', '전화하기'],
  },
  {
    path: '/en/day-trips/hue-city-tour-3-sites',
    bar: 'Contact',
    names: ['WhatsApp', 'Messenger', 'KakaoTalk', 'LINE', 'WeChat', 'Zalo', 'Call'],
  },
] as const;

for (const engine of Object.keys(ENGINES) as Engine[]) {
  test.describe(`the messages in ${engine} @local`, () => {
    test.beforeEach(waitForChannels);
    test.describe.configure({ timeout: 240_000 });

    for (const { device, viewport, userAgent } of [
      { device: 'phone', viewport: PHONE, userAgent: devices['iPhone 15'].userAgent },
      { device: 'computer', viewport: DESKTOP, userAgent: undefined },
    ]) {
      test(`AC14 ${engine} on a ${device}: WhatsApp, Messenger and LINE of /ko open with the Korean message, and LINE on a computer with the page of the account`, async ({}, testInfo) => {
        const browser = await ENGINES[engine].launch();
        try {
          const { baseURL } = testInfo.project.use;
          const context = await newEngineContext(browser, {
            viewport,
            ...(baseURL ? { baseURL } : {}),
            ...(userAgent ? { userAgent } : {}),
          });
          await stubChats(context);
          const page = await context.newPage();
          await openHydrated(page, '/ko/contact', HYDRATION_TIMEOUT);
          const links = main(page).getByRole('listitem').getByRole('link');
          const card = (name: string) => links.filter({ hasText: name }).first();

          await clickChat(
            page,
            card('WhatsApp'),
            linkExample('WhatsApp with the message in ko').href,
          );
          await clickChat(
            page,
            card('Messenger'),
            linkExample('Messenger with the message in ko').href,
          );
          const line = linkExample(
            'LINE with the message in ko, and its page with a QR code for a computer',
          );
          await clickChat(page, card('LINE'), device === 'phone' ? line.href : line.desktopHref);
        } finally {
          await browser.close();
        }
      });

      test(`AC14 ${engine} on a ${device}: WhatsApp of the page of Huế → Hội An in Vietnamese opens with the route and the line for the owner`, async ({}, testInfo) => {
        const browser = await ENGINES[engine].launch();
        try {
          const { baseURL } = testInfo.project.use;
          const context = await newEngineContext(browser, {
            viewport,
            ...(baseURL ? { baseURL } : {}),
          });
          await stubChats(context);
          const page = await context.newPage();
          await openHydrated(page, '/vi/routes/hue-di-hoi-an', HYDRATION_TIMEOUT);
          const cta = page.locator('.ld-cta');

          const [popup] = await Promise.all([
            page.waitForEvent('popup'),
            cta.getByRole('link', { name: 'WhatsApp' }).click(),
          ]);
          const url = new URL(popup.url());
          expect(url.origin + url.pathname).toBe(`https://wa.me/${WHATSAPP_NUMBER}`);
          expect(url.searchParams.get('text')).toBe(
            'Xin chào Lantern Drivers, tôi muốn đặt xe riêng.\n• Từ: Huế\n• Đến: Hội An\nPrivate car request: Hue → Hoi An.',
          );
        } finally {
          await browser.close();
        }
      });
    }

    test(`AC16 ${engine}: under 900 px, the contact bar of a route and of a tour has every app and WeChat, in the order of the language; from 900 px there is none`, async ({}, testInfo) => {
      const browser = await ENGINES[engine].launch();
      try {
        const { baseURL } = testInfo.project.use;
        const context = await newEngineContext(browser, {
          viewport: PHONE,
          ...(baseURL ? { baseURL } : {}),
        });
        const page = await context.newPage();
        for (const { path, bar, names } of BARS) {
          await page.setViewportSize(PHONE);
          await page.goto(path);
          await expect(channelButtonsOf(contactBar(page, bar)), path).toHaveText([...names]);
          const box = await contactBar(page, bar).boundingBox();
          expect(Math.round((box?.y ?? 0) + (box?.height ?? 0)), path).toBe(PHONE.height);

          await page.setViewportSize(DESKTOP);
          await expect(contactBar(page, bar), path).toBeHidden();
        }
      } finally {
        await browser.close();
      }
    });
  });
}

test.describe('the SEO of the Contact page @local', () => {
  test.beforeEach(waitForChannels);
  test.describe.configure({ timeout: 180_000 });

  for (const locale of ['en', 'vi'] as const) {
    test(`AC28 /${locale}/contact has the title, meta description, H1 and lead of the SPEC, and no noindex`, async ({
      request,
    }) => {
      const { status, html } = await htmlOf(request, `/${locale}/contact`);
      const head = headOf(html);
      const { title, description, h1, lead } = SEO[locale];

      expect(status).toBe(200);
      expect(titlesOf(head)).toEqual([`${title} · Lantern Drivers`]);
      expect(metaContents(head, 'description')).toEqual([description]);
      expect(metaContents(head, 'og:title')).toEqual([title]);
      expect(metaContents(head, 'og:description')).toEqual([description]);
      expect(metaContents(head, 'robots').join()).not.toContain('noindex');
      expect(
        headingsOf(html)
          .filter(({ level }) => level === 1)
          .map(({ text }) => text),
      ).toEqual([h1]);
      expect(html).toContain(lead);
    });

    test(`AC28 /${locale}/contact has one JSON-LD: a ContactPage about the Organization, with the email and the address of the page`, async ({
      request,
      baseURL,
    }) => {
      const origin = originOf(baseURL);
      const url = `${origin}/${locale}/contact`;
      const graph = graphOf((await htmlOf(request, `/${locale}/contact`)).html);
      const { title, description, home, name } = SEO[locale];

      expect(graph.map((node) => node['@type'])).toEqual([
        'Organization',
        'WebSite',
        'ContactPage',
        'BreadcrumbList',
      ]);
      expect(graph[0]).toMatchObject({
        name: 'Lantern Drivers',
        telephone: '+15555550102',
        email: SEED.email,
        address: SEED.address,
      });
      expect(graph[2]).toMatchObject({
        url,
        name: title,
        description,
        inLanguage: locale,
        about: { '@id': `${origin}/#organization` },
        breadcrumb: { '@id': `${url}#breadcrumb` },
      });
      expect(graph[3]).toMatchObject({
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { position: 1, name: home, item: `${origin}/${locale}` },
          { position: 2, name, item: url },
        ],
      });
      expect(JSON.stringify(graph)).not.toMatch(/LocalBusiness|openingHours|aggregateRating/);
    });
  }

  test('AC28 no other page has the email or the address in its JSON-LD', async ({ request }) => {
    const graph = graphOf((await htmlOf(request, '/en')).html);
    const organization = nodeOf(graph, 'Organization');

    expect(organization).not.toHaveProperty('email');
    expect(organization).not.toHaveProperty('address');
  });

  test('AC28 each language has its own title and description, its lang, its canonical, its hreflang and its place in the sitemap', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const versions = {
      ...Object.fromEntries(
        LOCALES.map((locale) => [tagOf(locale), `${origin}/${locale}/contact`]),
      ),
      'x-default': `${origin}/en/contact`,
    };
    const webDir = dirname(test.info().project.testDir);
    const descriptions = new Set<string>();
    for (const locale of LOCALES) {
      const url = `${origin}/${locale}/contact`;
      const { status, html } = await htmlOf(request, `/${locale}/contact`);
      const head = headOf(html);
      const words = readMessages(webDir, locale).Contact as Record<string, string>;

      expect(status, url).toBe(200);
      expect(html, url).toMatch(new RegExp(`<html[^>]* lang="${tagOf(locale)}"`));
      expect(titlesOf(head), url).toEqual([`${words.metaTitle} · Lantern Drivers`]);
      expect(linksOf(head), url).toEqual({ canonical: [url], hreflang: versions });
      expect(metaContents(head, 'og:url'), url).toEqual([url]);
      expect(metaContents(head, 'og:image'), url).toHaveLength(1);
      for (const description of metaContents(head, 'description')) descriptions.add(description);
    }
    expect(descriptions.size).toBe(LOCALES.length);

    const { html: xml } = await htmlOf(request, '/sitemap.xml');
    const entries = sitemapUrlsOf(xml).filter(({ loc }) => loc.endsWith('/contact'));
    expect(entries).toEqual(
      LOCALES.map((locale) => ({ loc: `${origin}/${locale}/contact`, links: versions })),
    );
  });
});

// A web of its own on a stub api, whose settings are those of the seed but for what each test changes: the steps below
// run in order on the same server. The stub passes every other request on to the api this machine starts.
const PORTS = STUB_SITE_PORTS.contact;
const WEB_URL = `http://localhost:${PORTS.web}`;

test.describe('the Contact page on chosen settings @local', () => {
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
    web = await startWeb(webDir, PORTS, { SITE_INDEXING: 'true' });
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** Gives the web other settings, as the api does after a save, and waits until the page has `mark`. */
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
      .poll(async () => mark((await htmlOf(request, `${WEB_URL}/en/contact`)).html), {
        timeout: 30_000,
        intervals: [500],
      })
      .toBe(true);
  }

  test('NFR4 answers 200 while the api has never answered, with no channel, no call to action, no address and no map', async ({
    page,
  }) => {
    const response = await page.goto(`${WEB_URL}/en/contact`);

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SEO.en.h1);
    await expect(main(page).getByText(SEO.en.leadNoPhone)).toBeVisible();
    await expect(main(page).getByRole('heading', { level: 2 })).toHaveCount(0);
    await expect(main(page).getByRole('link')).toHaveText(['Home']);
  });

  test('AC10 what the admin has not given is not there: no email, no QR code and no phone, and the rest stays', async ({
    page,
    request,
  }) => {
    const { contactChannels, contactInfo } = seedOf();
    await giveSettings(
      request,
      {
        contactChannels: { whatsapp: contactChannels.whatsapp ?? '', wechat: SEED.wechat },
        wechatQr: null,
        contactInfo: { ...contactInfo, email: null },
      },
      (html) => html.includes('Chat apps<') && !html.includes('mailto:'),
    );
    await page.goto(`${WEB_URL}/en/contact`);

    await expect(main(page).getByText(SEO.en.leadNoPhone)).toBeVisible();
    const apps = main(page).getByRole('region', { name: 'Chat apps', exact: true });
    await expect(apps.getByRole('listitem')).toHaveCount(2);
    await expect(apps.getByText('Search our ID in WeChat.')).toBeVisible();
    await expect(apps.getByRole('img', { name: 'WeChat QR code' })).toHaveCount(0);
    await expect(main(page).getByText(SEED.address, { exact: true })).toBeVisible();
    await expect(main(page).getByText('Email', { exact: true })).toHaveCount(0);
    const graph = graphOf((await htmlOf(request, `${WEB_URL}/en/contact`)).html);
    expect(nodeOf(graph, 'Organization')).not.toHaveProperty('email');
  });

  test('AC10 with no channel, there are neither cards nor the call to action, and the address and the hours stay', async ({
    page,
    request,
  }) => {
    await giveSettings(request, { contactChannels: {} }, (html) => !html.includes('wa.me'));
    await page.goto(`${WEB_URL}/en/contact`);

    await expect(main(page).getByRole('heading', { level: 2 })).toHaveText(['Address and hours']);
    await expect(main(page).getByText(HOURS.en, { exact: true })).toBeVisible();
  });

  for (const missing of ['address', 'mapEmbedUrl'] as const) {
    test(`AC11 with no ${missing}, there is no map and no "Open in Google Maps"`, async ({
      page,
      request,
    }) => {
      const contactInfo = { ...seedOf().contactInfo, [missing]: null };
      await giveSettings(
        request,
        { contactInfo },
        (html) => html.includes('wa.me') && !html.includes('google.com/maps'),
      );
      await page.goto(`${WEB_URL}/en/contact`);

      await expect(main(page).getByRole('link', { name: 'Open in Google Maps' })).toHaveCount(0);
      await expect(main(page).getByRole('button', { name: 'Show map' })).toHaveCount(0);
      await expect(main(page).getByText(HOURS.en, { exact: true })).toBeVisible();
    });
  }

  for (const holidayTheme of ['default', 'christmas'] as const) {
    test(`AC27 axe finds no violation, ${holidayTheme} theme, light and dark, on a phone and a desktop`, async ({
      page,
      request,
    }) => {
      await stubMaps(page.context());
      await giveSettings(
        request,
        { holidayTheme },
        (html) =>
          html.includes(`data-holiday="${holidayTheme}"`) && html.includes('google.com/maps'),
      );
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        for (const viewport of [PHONE, DESKTOP]) {
          await page.setViewportSize(viewport);
          await openHydrated(page, `${WEB_URL}/en/contact`);
          await expect(page.locator('html')).toHaveAttribute('data-mode', colorScheme);

          const { violations } = await scanWcag(page);
          expect(violations, `${colorScheme} at ${viewport.width} px`).toEqual([]);
        }
      }
    });
  }

  test('AC27 at 390 px in every language, nothing scrolls sideways or is cut, and every touch target of the page is 44 px at least', async ({
    page,
    request,
  }) => {
    await giveSettings(request, {}, (html) => html.includes('google.com/maps'));
    await page.setViewportSize(PHONE);
    for (const locale of LOCALES) {
      await openHydrated(page, `${WEB_URL}/${locale}/contact`);

      expect(await scrollsSideways(page), locale).toBe(false);
      expect(await cutTexts(page), locale).toEqual([]);
      expect(await smallTargets(page), locale).toEqual([]);
    }
  });

  test('AC27 the keyboard reaches every control of the page, with a ring on each', async ({
    page,
  }) => {
    await stubMaps(page.context());
    // Tall enough for the whole page: with no scroll, the map never takes the place of "Show map" on its own.
    await page.setViewportSize({ width: DESKTOP.width, height: 3000 });
    await openHydrated(page, `${WEB_URL}/en/contact`);

    expect(await keyboardPass(page)).toEqual({ withoutRing: [], unreached: [] });
  });

  test('NFR4 keeps the last settings it read when the api then stops answering', async ({
    page,
    request,
  }) => {
    api?.setMode({ kind: 'hang' });
    await request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: ['brand'] },
    });
    const response = await page.goto(`${WEB_URL}/en/contact`);

    expect(response?.status()).toBe(200);
    await expect(cards(page)).toHaveCount(7);
    await expect(main(page).getByText(SEED.address, { exact: true })).toBeVisible();
  });
});
