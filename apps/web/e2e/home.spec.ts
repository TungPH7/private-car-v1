import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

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
    readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'),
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
  contactChannels: { whatsapp?: string };
}

/** Whether the api the web reads has a WhatsApp value, which "Chat with us" needs (AC4). */
async function hasWhatsApp(page: Page): Promise<boolean> {
  const response = await page.request.get(`${API_URL}/api/v1/site-settings`, {
    headers: API_HEADERS,
  });
  if (!response.ok()) return false;
  const settings = (await response.json()) as Settings;
  return Boolean(settings.contactChannels.whatsapp);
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

/** Opens a page and waits for hydration, when the theme switch of the footer presses the choice saved. */
async function openPage(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout: 30_000,
  });
}

test.describe('AC1 the home page on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('AC1 shows the header, a hero one screen tall with one H1, the lead and the placeholder photo, then the footer', async ({
    page,
  }) => {
    await openPage(page, '/en');
    const banner = page.getByRole('banner');

    await expect(banner.getByRole('link', { name: 'Lantern Drivers' })).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Open menu' })).toBeVisible();
    const chat = banner.getByRole('link', { name: 'Chat with us' });
    if (await hasWhatsApp(page)) await expect(chat).toBeVisible();
    else await expect(chat).toHaveCount(0);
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

    // The rating chip and the search bar of the design are not in this Epic.
    await expect(page.getByText(/on Google|trips driven/)).toHaveCount(0);
    await expect(page.getByRole('search')).toHaveCount(0);

    // Then the footer, right under the hero.
    const footer = page.getByRole('contentinfo');
    await expect(footer).toBeVisible();
    expect((await footer.boundingBox())?.y).toBe(box?.height);
    // No horizontal scroll on a phone.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});

test.describe('AC2 the home page on a desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('AC2 shows the header with no main menu, a full-width hero with its text in the 1200px column, then the footer', async ({
    page,
  }) => {
    await openPage(page, '/en');
    const banner = page.getByRole('banner');

    await expect(banner.getByRole('link', { name: 'Lantern Drivers' })).toBeVisible();
    await expect(banner.getByRole('button', { name: /Switch to (dark|light) mode/ })).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Language: English' })).toBeVisible();
    const chat = banner.getByRole('link', { name: 'Chat with us' });
    if (await hasWhatsApp(page)) await expect(chat).toBeVisible();
    else await expect(chat).toHaveCount(0);
    await expect(banner.getByRole('button', { name: 'Open menu' })).toBeHidden();
    await expect(banner.getByRole('navigation')).toHaveCount(0);

    // Edge to edge and one screen tall.
    const hero = page.locator('main section').first();
    const box = await hero.boundingBox();
    expect(box).toMatchObject({ x: 0, y: 0, width: 1440 });
    expect(box?.height).toBeGreaterThanOrEqual(900);

    // The text starts 32px inside the 1200px column: (1440 - 1200) / 2 + 32 = 152, as the wordmark of the bar does.
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveText(HOME.en.h1);
    expect((await h1.boundingBox())?.x).toBe(152);
    expect((await banner.getByRole('link', { name: 'Lantern Drivers' }).boundingBox())?.x).toBe(
      152,
    );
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

for (const browserName of ['chromium', 'firefox', 'webkit'] as const) {
  test.describe(`AC7 ${browserName}`, () => {
    test.use({ browserName });

    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      test(`AC7 shows the header, the hero and the footer at ${viewport.width}px with no console error`, async ({
        page,
      }) => {
        const errors: string[] = [];
        page.on('console', (message) => {
          if (message.type() === 'error') errors.push(message.text());
        });
        page.on('pageerror', (error) => errors.push(error.message));
        await page.setViewportSize(viewport);

        await openPage(page, '/en');

        await expect(
          page.getByRole('banner').getByRole('link', { name: 'Lantern Drivers' }),
        ).toBeVisible();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(HOME.en.h1);
        await expect(page.getByText(HOME.en.lead)).toBeVisible();
        await expect(page.getByRole('contentinfo')).toBeVisible();
        expect(errors).toEqual([]);
      });
    }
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
