import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { type AddressInfo } from 'node:net';
import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';

import { collectErrors, type Engine, ENGINES, newEngineContext } from './support/engines';
import { test } from './support/fixtures';

// The home page of the web (Story PCAR-23 of PCAR-8, USR-HOME01): the header, the hero and the footer, on a phone and
// on a desktop (AC1, AC2), in Chromium, Firefox and WebKit with a clean console (AC7), and with every string of the
// interface in the language of the page, never a raw key or English on a page of another language (AC17). The copy of
// the hero, the title and the meta description are those of the SEO section of the SPEC, read on the HTML of the
// response, before any script runs.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = process.env.E2E_API_URL ?? `http://localhost:${3001 + OFFSET}`;
const USER = process.env.E2E_HTTP_USER;
const PASSWORD = process.env.E2E_HTTP_PASSWORD;
// The basic auth of the api host of an environment, sent to that host only.
const API_HEADERS: Record<string, string> =
  process.env.E2E_API_URL && USER && PASSWORD
    ? { authorization: `Basic ${Buffer.from(`${USER}:${PASSWORD}`).toString('base64')}` }
    : {};

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;

type MessageTree = { [key: string]: string | MessageTree };

const readMessages = (locale: string) =>
  JSON.parse(
    readFileSync(join(__dirname, '..', 'messages', `${locale}.json`), 'utf8'),
  ) as MessageTree;

/** Every leaf of a tree of messages, as `Namespace.key` and its string. */
function leaves(tree: MessageTree, prefix = ''): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : leaves(value, `${prefix}${key}.`),
  );
}

/** A message as the page shows it: the tags of rich text, such as `<accent>`, dropped. */
const plain = (text: string) => text.replace(/<\/?[a-z]+>/g, '');

const HOME = {
  en: {
    title: 'Private car with driver in Central Vietnam · Lantern Drivers',
    description:
      'Private car with driver in Central Vietnam: Da Nang, Hoi An, Hue. Airport transfers, Hai Van Pass, day trips, fixed price per car. Chat with us to book.',
    h1: 'Private car with driver across Central Vietnam',
    chip: 'Da Nang · Hoi An · Hue',
    lead: 'Airport transfers, the Hai Van Pass and day trips in a 4- or 7-seat car, with a fixed price per car and stops wherever you like.',
  },
  vi: {
    title: 'Thuê xe riêng có tài xế ở miền Trung · Lantern Drivers',
    description:
      'Thuê xe riêng có tài xế miền Trung: Đà Nẵng, Hội An, Huế. Đón tiễn sân bay, đèo Hải Vân, tour trong ngày, xe 4, 7 chỗ, giá cố định theo xe. Nhắn tin để đặt xe.',
    h1: 'Thuê xe riêng có tài xế khắp miền Trung',
    chip: 'Đà Nẵng · Hội An · Huế',
    lead: 'Đón tiễn sân bay, qua đèo Hải Vân và tour trong ngày bằng xe 4 hoặc 7 chỗ, giá cố định theo xe và dừng ở bất cứ đâu bạn muốn.',
  },
};

interface Settings {
  brandName: string;
  contactChannels: Record<string, string | null | undefined>;
}

/** Whether the api the web reads has a channel, which "Chat with us" needs (AC12 of PCAR-152). */
async function hasChannel(page: Page): Promise<boolean> {
  const response = await page.request.get(`${API_URL}/api/v1/site-settings`, {
    headers: API_HEADERS,
  });
  if (!response.ok()) return false;
  const settings = (await response.json()) as Settings;
  return Object.values(settings.contactChannels).some(Boolean);
}

/** The `<head>` of an HTML document, as the server sent it. */
const headOf = (html: string) => html.slice(0, html.indexOf('</head>'));

const decode = (text: string) =>
  text
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');

/** Starts a server on a free port of this machine, and resolves to its origin. */
async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  return `http://localhost:${(server.address() as AddressInfo).port}`;
}

/** Opens a page and waits for hydration, when the theme switch of the footer presses the choice saved. */
async function openPage(page: Page, path: string, timeout = 30_000) {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout,
  });
}

/**
 * Opens /en until "Chat with us" of the header follows the channels of the api (AC4): the web may have asked
 * before the api was up, and then shows its defaults for 60 seconds at most (NFR6).
 */
async function openWithChat(page: Page) {
  const expected = (await hasChannel(page)) ? 1 : 0;
  const chat = page.getByRole('banner').getByRole('button', { name: 'Chat with us' });
  await expect
    .poll(
      async () => {
        await openPage(page, '/en');
        return chat.count();
      },
      { timeout: 90_000, intervals: [5_000] },
    )
    .toBe(expected);
  if (expected) await expect(chat).toBeVisible();
}

test.describe('AC1 the home page on a phone', () => {
  test.describe.configure({ timeout: 120_000 });
  test.use({ viewport: { width: 390, height: 844 } });

  test('AC1 shows the header, a hero one screen tall with one H1, the lead and the placeholder photo, then the footer', async ({
    page,
  }) => {
    await openWithChat(page);
    const banner = page.getByRole('banner');

    await expect(banner.getByRole('link', { name: 'Lantern Drivers' })).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Open menu' })).toBeVisible();
    // The theme button and the main menu of the desktop are not on a phone.
    await expect(banner.getByRole('button', { name: /Switch to (dark|light) mode/ })).toBeHidden();
    await expect(banner.getByRole('navigation')).toHaveCount(0);

    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveText(HOME.en.h1);
    await expect(page.getByText(HOME.en.lead)).toBeVisible();
    await expect(page.getByText(HOME.en.chip)).toBeVisible();

    // The hero starts at the top of the page, under the bar, and is one screen tall; its text starts at 300px.
    const hero = page.locator('main section').first();
    const box = await hero.boundingBox();
    expect(box?.y).toBe(0);
    expect(box?.height).toBeGreaterThanOrEqual(844);
    const chipBox = await page.getByText(HOME.en.chip).boundingBox();
    expect(chipBox?.y).toBe(300);
    const photo = hero.locator('[data-hero-photo]');
    await expect(photo).toHaveAttribute('aria-hidden', 'true');
    expect((await photo.boundingBox())?.height).toBe(box?.height);
    // The header lies on the hero, not above it.
    const bannerBox = await banner.boundingBox();
    expect(bannerBox?.y).toBe(8);

    // The rating chip of the design is not in this Epic; the message bar of PCAR-52, which takes the place of its search
    // bar, is a form, not a search (USR-HOME01.22 of PCAR-52).
    await expect(page.getByText(/on Google|trips driven/)).toHaveCount(0);
    await expect(page.getByRole('search')).toHaveCount(0);

    // Then the footer, right under the hero.
    const footer = page.getByRole('contentinfo');
    await expect(footer).toBeVisible();
    expect((await footer.boundingBox())?.y).toBe(box?.height);
    // No horizontal scroll on a phone.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });

  test('AC1 keeps the text of the hero above the band of the photo at the bottom', async ({
    page,
  }) => {
    await openPage(page, '/en');
    const hero = page.locator('main section').first();
    const heroBox = await hero.boundingBox();
    const leadBox = await page.getByText(HOME.en.lead).boundingBox();
    const leadBottom = (leadBox?.y ?? 0) + (leadBox?.height ?? 0);
    const bar = hero.getByRole('form', { name: 'Book a private car on WhatsApp' });
    if ((await bar.count()) === 0) {
      // With no message bar (no WhatsApp, AC10 of PCAR-52), the band shows from 380px above the bottom of the hero:
      // the muted lead never lies on the blue of the sea.
      expect(leadBottom).toBeLessThanOrEqual((heroBox?.y ?? 0) + (heroBox?.height ?? 0) - 380);
    } else {
      // With the message bar of PCAR-52, the band lies under the bar, which is space-6 under the lead at least; the
      // E2E of PCAR-52 measures the band itself (message-bar.spec.ts).
      expect(leadBottom + 24).toBeLessThanOrEqual((await bar.boundingBox())?.y ?? 0);
    }
  });

  for (const locale of LOCALES) {
    test(`AC1 /${locale} keeps its highlighted words inside a screen of 320px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(`/${locale}`);
      const accent = page.getByRole('heading', { level: 1 }).locator('span');
      const box = await accent.boundingBox();
      // The 16px gutter of the hero on each side, and nothing of the hero wider than the screen.
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320 - 16);
      const hero = page.locator('main section').first();
      expect(await hero.evaluate((element) => element.scrollWidth)).toBe(320);
    });
  }
});

test.describe('AC2 the home page on a desktop', () => {
  test.describe.configure({ timeout: 120_000 });
  test.use({ viewport: { width: 1440, height: 900 } });

  test('AC2 shows the header with its main menu, a full-width hero with its text in the 1200px column, then the footer', async ({
    page,
  }) => {
    await openWithChat(page);
    const banner = page.getByRole('banner');

    await expect(banner.getByRole('link', { name: 'Lantern Drivers' })).toBeVisible();
    await expect(banner.getByRole('button', { name: /Switch to (dark|light) mode/ })).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Language: English' })).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Open menu' })).toBeHidden();
    // The main menu shows from 900px, with "Routes" (AC15 of PCAR-52), "Day trips" (AC3 of PCAR-104), "Cars" and
    // "Drivers" (AC9 of PCAR-154).
    await expect(banner.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveText([
      'Routes',
      'Day trips',
      'Cars',
      'Drivers',
    ]);

    // Edge to edge and one screen tall.
    const hero = page.locator('main section').first();
    const box = await hero.boundingBox();
    expect(box).toMatchObject({ x: 0, y: 0, width: 1440 });
    expect(box?.height).toBeGreaterThanOrEqual(900);

    // The text starts 32px inside the 1200px column: (1440 - 1200) / 2 + 32 = 152, as the wordmark of the bar does.
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveText(HOME.en.h1);
    expect((await h1.boundingBox())?.x).toBe(152);
    // The wordmark lines up with it, within the 1px border of the glass bar.
    const wordmarkX = (await banner.getByRole('link', { name: 'Lantern Drivers' }).boundingBox())
      ?.x;
    expect(Math.abs((wordmarkX ?? 0) - 152)).toBeLessThanOrEqual(1);
    // The display style of the design: 56px, 800.
    expect(await h1.evaluate((element) => getComputedStyle(element).fontSize)).toBe('56px');
    // "Central Vietnam" stays on one line, in blue-bright, with its underline.
    const accent = h1.locator('span');
    await expect(accent).toHaveText('Central Vietnam');
    await expect(accent).toHaveCSS('white-space', 'nowrap');
    await expect(accent.locator('svg')).toHaveAttribute('aria-hidden', 'true');

    await expect(page.getByText(/on Google|trips driven/)).toHaveCount(0);
    await expect(page.getByRole('search')).toHaveCount(0);

    const footer = page.getByRole('contentinfo');
    await expect(footer).toBeVisible();
    expect((await footer.boundingBox())?.y).toBe(box?.height);
  });

  for (const locale of ['en', 'vi'] as const) {
    test(`AC2 /${locale} sends the H1, the title and the meta description of the SEO section in the HTML of the server`, async ({
      request,
    }) => {
      const response = await request.get(`/${locale}`);
      expect(response.status()).toBe(200);
      const html = await response.text();
      const head = headOf(html);

      expect(decode(/<title>([^<]*)<\/title>/.exec(head)?.[1] ?? '')).toBe(HOME[locale].title);
      expect(decode(/<meta name="description" content="([^"]*)"/.exec(head)?.[1] ?? '')).toBe(
        HOME[locale].description,
      );
      // One H1, in the HTML before any script runs: the LCP of the page (NFR4).
      const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)];
      expect(h1s).toHaveLength(1);
      expect(decode((h1s[0]?.[1] ?? '').replace(/<[^>]+>/g, ''))).toBe(HOME[locale].h1);
      expect(decode(html.replace(/<!-- -->/g, ''))).toContain(HOME[locale].lead);
    });
  }
});

// Korean, Japanese and Chinese break a line between any two letters, unless told where their words end: the H1 broke
// "運転手付き" and "专职司机" in two at 1440px, and the underline of the highlighted words touched the letters of the
// line under them (QA of PCAR-23). The words of each H1, each of which stays on one line; Korean breaks at its spaces.
const H1_WORDS: Record<(typeof LOCALES)[number], string[]> = {
  en: ['Private', 'car', 'with', 'driver', 'across', 'Central', 'Vietnam'],
  vi: ['Thuê', 'xe', 'riêng', 'có', 'tài', 'xế', 'khắp', 'miền', 'Trung'],
  ko: ['베트남', '중부', '기사', '포함', '차량'],
  zh: ['越南中部包车，', '专职司机', '全程接送'],
  ja: ['ベトナム中部を', '運転手付き', '専用車で'],
  fr: ['Voiture', 'privée', 'avec', 'chauffeur', 'dans', 'tout', 'le', 'centre', 'du', 'Vietnam'],
};

/** The lines of the H1 as the page draws them, and the box of the underline of its highlighted words. */
async function h1Layout(page: Page) {
  return page.getByRole('heading', { level: 1 }).evaluate((h1) => {
    const lines: { text: string; top: number; hasAccent: boolean }[] = [];
    const accent = h1.querySelector('span');
    const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? '';
      for (let index = 0; index < text.length; index += 1) {
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        const rect = range.getBoundingClientRect();
        // A space where a line breaks takes no room.
        if (rect.width === 0) continue;
        let line = lines.at(-1);
        if (!line || Math.abs(rect.top - line.top) >= rect.height / 2) {
          line = { text: '', top: rect.top, hasAccent: false };
          lines.push(line);
        }
        line.text += text[index] ?? '';
        line.top = Math.min(line.top, rect.top);
        line.hasAccent ||= Boolean(accent?.contains(node));
      }
    }
    const underline = accent?.querySelector('svg')?.getBoundingClientRect();
    return {
      lines: lines.map(({ text, top, hasAccent }) => ({ text: text.trim(), top, hasAccent })),
      underlineBottom: underline?.bottom ?? 0,
    };
  });
}

for (const viewport of [
  { code: 'AC1', width: 320, height: 640 },
  { code: 'AC1', width: 390, height: 844 },
  { code: 'AC2', width: 1440, height: 900 },
]) {
  test.describe(`${viewport.code} the H1 at ${viewport.width}px in every language`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const locale of LOCALES) {
      test(`${viewport.code} /${locale} breaks the H1 between words only, its underline clear of the next line`, async ({
        page,
      }) => {
        await page.goto(`/${locale}`);
        const { lines, underlineBottom } = await h1Layout(page);
        const texts = lines.map((line) => line.text);

        for (const word of H1_WORDS[locale]) {
          expect(
            texts.some((text) => text.includes(word)),
            `"${word}" on one line of ${JSON.stringify(texts)}`,
          ).toBe(true);
        }
        // The last line that holds highlighted words: the line under it starts below their underline.
        const accentLine = lines.findLastIndex((line) => line.hasAccent);
        const next = lines[accentLine + 1];
        if (next) expect(underlineBottom).toBeLessThanOrEqual(next.top);
      });
    }
  });
}

for (const engine of Object.keys(ENGINES) as Engine[]) {
  test.describe(`AC7 ${engine}`, () => {
    test.describe.configure({ timeout: 120_000 });

    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      test(`AC7 ${engine} shows the header, the hero and the footer at ${viewport.width}px with no console error`, async ({}, testInfo) => {
        const browser = await ENGINES[engine].launch();
        try {
          const { baseURL, httpCredentials } = testInfo.project.use;
          const context = await newEngineContext(browser, {
            viewport,
            ...(baseURL ? { baseURL } : {}),
            ...(httpCredentials ? { httpCredentials } : {}),
          });
          const page = await context.newPage();
          const errors = collectErrors(page);

          // Three engines run at once on the dev server: hydration may take longer than in the other tests.
          await openPage(page, '/en', 60_000);

          const banner = page.getByRole('banner');
          await expect(banner.getByRole('link', { name: 'Lantern Drivers' })).toBeVisible();
          await expect(
            banner.getByRole('button', {
              name: viewport.width < 900 ? 'Open menu' : 'Language: English',
            }),
          ).toBeVisible();
          await expect(page.getByRole('heading', { level: 1 })).toHaveText(HOME.en.h1);
          await expect(page.getByText(HOME.en.chip)).toBeVisible();
          await expect(page.getByText(HOME.en.lead)).toBeVisible();
          await expect(page.getByRole('contentinfo')).toBeVisible();
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      });
    }

    // Development and Staging sit behind basic auth, which the project sends to the origin of the web only. WebKit
    // drops `httpCredentials` whose origin has the default port, as https://<host> of an environment has, and answered
    // 401 there (QA of PCAR-23). A proxy on this machine plays an environment and a host of another origin, both on
    // the default port, with credentials made up for the test.
    test(`AC7 ${engine} sends the basic auth of an environment to the origin of the web only`, async () => {
      const credentials = { username: 'qa', password: 'not-a-secret' };
      const expected = `Basic ${Buffer.from(`${credentials.username}:${credentials.password}`).toString('base64')}`;
      const seenByOther: (string | undefined)[] = [];
      const proxy = createServer((request, response) => {
        if (request.headers.host === 'other.test') {
          seenByOther.push(request.headers.authorization);
          response.writeHead(200, { 'content-type': 'image/svg+xml' });
          response.end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');
          return;
        }
        if (request.headers.authorization !== expected) {
          response.writeHead(401, { 'www-authenticate': 'Basic realm="environment"' });
          response.end();
          return;
        }
        response.writeHead(200, { 'content-type': 'text/html' });
        response.end(
          '<!doctype html><title>site</title><img src="http://other.test/pixel.svg" alt="">',
        );
      });
      const proxyUrl = await listen(proxy);

      const browser = await ENGINES[engine].launch({ proxy: { server: proxyUrl } });
      try {
        const context = await newEngineContext(browser, {
          viewport: { width: 390, height: 844 },
          baseURL: 'http://environment.test',
          httpCredentials: { ...credentials, origin: 'http://environment.test' },
        });
        const page = await context.newPage();
        const response = await page.goto('/');
        expect(response?.status()).toBe(200);
        await expect.poll(() => seenByOther.length).toBe(1);
        expect(seenByOther).toEqual([undefined]);
      } finally {
        await browser.close();
        proxy.closeAllConnections();
        await new Promise((resolve) => proxy.close(resolve));
      }
    });
  });
}

test.describe('AC17 every string in the language of the page', () => {
  const english = leaves(readMessages('en'));

  for (const locale of LOCALES) {
    for (const path of [`/${locale}`, `/${locale}/khong-co`]) {
      test(`AC17 ${path} shows no raw key${locale === 'en' ? '' : ' and no English string'}`, async ({
        page,
      }) => {
        const response = await page.goto(path);
        expect([200, 404]).toContain(response?.status());
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        // Every text of the page, hidden lists and the closed menu included, and every accessible name the page sets.
        const texts = await page.evaluate(() => {
          const values: string[] = [document.title];
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const parent = node.parentElement?.tagName;
            if (parent === 'SCRIPT' || parent === 'STYLE') continue;
            // The brand reads the same in every language, and its last word is also a word of the English pages.
            if (node.parentElement?.closest('.ld-wordmark')) continue;
            const text = node.textContent?.trim();
            if (text) values.push(text);
          }
          for (const element of document.querySelectorAll('[aria-label]')) {
            values.push(element.getAttribute('aria-label') ?? '');
          }
          for (const element of document.querySelectorAll('h1, p')) {
            values.push(element.textContent?.trim() ?? '');
          }
          return values;
        });

        const keys = english.map(([key]) => key);
        expect(texts.filter((text) => keys.includes(text))).toEqual([]);

        if (locale !== 'en') {
          const own = new Map(leaves(readMessages(locale)));
          // The strings of en.json that this language translates differently; a proper name that stays the same in
          // every language is not one of them.
          const englishOnly = english
            .filter(([key, text]) => own.get(key) !== text)
            .map(([, text]) => plain(text));
          expect(texts.filter((text) => englishOnly.includes(text))).toEqual([]);
        }
      });
    }
  }
});
