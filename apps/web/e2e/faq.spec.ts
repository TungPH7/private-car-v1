import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { type APIRequestContext, expect, type Locator, type Page } from '@playwright/test';

import { scanWcag } from './support/axe';
import { clickChat, openHydrated, stubChats } from './support/chats';
import { linkExample, waitForChannels } from './support/contact';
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

// Epic PCAR-152 (Story PCAR-158): About us (USR-INFO01), How booking works (USR-INFO03) and the FAQ (USR-INFO04). The
// part of each criterion that this Story builds:
// - AC5: About us with no text in Japanese shows the English one with noindex.
// - AC6: the order of About us, its five places, and its photo: 4:5 on the right from 900 px, 4:3 under the text below,
//   or a band of colour while there is none.
// - AC7: the three steps and the two cards of How booking works, and a section with no `###` as plain text.
// - AC8: the groups of the FAQ, its first question open, its chips, its channels, and its questions with no JavaScript.
// - AC9: a question that is off, or only in English, is not on /fr; with no question in French, /fr shows the English
//   ones with noindex.
// - AC14: the message of the page in WhatsApp, Messenger and LINE of the channels at the end of the three pages.
// - AC27: axe in the light, the dark and the Christmas theme; at 390 px in the six languages, no sideways scroll, no cut
//   text and touch targets of 44 px.
// - AC28: the title, meta description, canonical, hreflang, Open Graph, JSON-LD and sitemap of the SEO section.
// - AC31: the drafts of the three pages in the six languages say the business terms of the SPEC.
// NFR4: 500 with noindex while the web has never read a page, and the last good questions when the api then fails.
// The links of the footer to the three pages (AC4) are in info-pages.spec.ts.
//
// The tests that read the indexing flag, the seed of the api of this machine, or that need an api with chosen texts, are
// tagged @local.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
type Locale = (typeof LOCALES)[number];
const PAGES = ['about', 'how-booking-works', 'faq'] as const;
type PageName = (typeof PAGES)[number];

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** The language tag of a locale, in `<html lang>` and in hreflang. */
const tagOf = (locale: Locale) => (locale === 'zh' ? 'zh-Hans' : locale);

/** The strings of USR-INFO01, 03 and 04 in the SEO section of the SPEC, word for word, and the H2 of their design. */
const SEO = {
  en: {
    about: {
      name: 'About us',
      title: 'About our local drivers in Central Vietnam',
      description:
        'Meet the local drivers behind your private car in Da Nang, Hoi An, Hue, Quang Tri and Quang Binh. Fixed price per car. Message us to plan your trip today.',
      h1: 'Local drivers in Central Vietnam',
      h2: ['How we look after your trip', 'Where we drive', 'Plan your trip with us'],
    },
    'how-booking-works': {
      name: 'How booking works',
      title: 'How to book a driver in Central Vietnam',
      description:
        'How to book a private car with driver in Da Nang, Hoi An and Hue: send your trip, get one price per car, no deposit. Message us on the app you already use.',
      h1: 'How to book a private driver',
      h2: [
        'Three steps to book your driver',
        'What to send us',
        'Good to know',
        'Start with one message',
      ],
    },
    faq: {
      name: 'FAQ',
      title: 'Private driver FAQ: booking and prices',
      description:
        'Answers about hiring a private driver in Central Vietnam: how to book, what the price per car covers, airport pickups and changes. Still unsure? Ask us.',
      h1: 'Private driver questions and answers',
      h2: [
        'Booking',
        'Prices and payment',
        'Airport pickup',
        'Cancellation and changes',
        'Still have a question?',
      ],
    },
  },
  vi: {
    about: {
      name: 'Giới thiệu',
      title: 'Tài xế địa phương ở miền Trung Việt Nam',
      description:
        'Gặp gỡ tài xế địa phương lái xe riêng ở Đà Nẵng, Hội An, Huế, Quảng Trị và Quảng Bình. Giá cố định theo xe. Nhắn cho chúng tôi để lên kế hoạch chuyến đi.',
      h1: 'Tài xế địa phương ở miền Trung',
      h2: [
        'Chúng tôi phục vụ bạn thế nào',
        'Chúng tôi chạy đâu',
        'Lên kế hoạch chuyến đi cùng chúng tôi',
      ],
    },
    'how-booking-works': {
      name: 'Cách đặt xe',
      title: 'Cách đặt xe riêng có tài xế ở miền Trung',
      description:
        'Cách đặt xe riêng có tài xế ở Đà Nẵng, Hội An và Huế: gửi chuyến đi, nhận giá cho cả xe, không đặt cọc. Nhắn cho chúng tôi trên ứng dụng bạn đang dùng.',
      h1: 'Cách đặt xe riêng có tài xế',
      h2: [
        'Ba bước đặt xe riêng',
        'Cần gửi cho chúng tôi những gì',
        'Điều cần biết',
        'Bắt đầu bằng một tin nhắn',
      ],
    },
    faq: {
      name: 'Câu hỏi thường gặp',
      title: 'Hỏi đáp đặt xe riêng, giá và đón sân bay',
      description:
        'Trả lời câu hỏi về thuê xe riêng có tài xế ở miền Trung: cách đặt, giá theo xe gồm gì, đón sân bay, đổi và hủy chuyến. Còn thắc mắc? Nhắn cho chúng tôi.',
      h1: 'Hỏi đáp đặt xe riêng',
      h2: ['Đặt xe', 'Giá và thanh toán', 'Đón sân bay', 'Hủy và thay đổi', 'Còn câu hỏi?'],
    },
  },
} as const;

/** Whether the page scrolls sideways. */
const scrollsSideways = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );

/** The question of each `details` of the FAQ, in the order of the page. */
const questionsOf = (page: Page) => page.getByRole('main').locator('details > summary');

/** The box of a part of the page. */
async function boxOf(
  part: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await part.boundingBox();
  if (!box) throw new Error('the part has no box');
  return box;
}

test.describe('the pages on the api the web reads', () => {
  // The dev server compiles each page on its first request.
  test.describe.configure({ timeout: 120_000 });

  test('AC6 About us has its breadcrumb, one H1, its lead, the four strengths, the text of the admin, the five places and the channels, in this order', async ({
    page,
  }) => {
    const response = await page.goto('/en/about');
    expect(response?.status()).toBe(200);
    const main = page.getByRole('main');

    const breadcrumb = main.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(breadcrumb.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/en');
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('About us');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);

    const strengths = main.locator('.ld-trust-strip__title');
    await expect(strengths).toHaveText([
      '4- and 7-seat cars',
      'Price per car',
      'Book by chat',
      'Met at arrivals',
    ]);

    const drive = main.getByRole('region', { name: 'Where we drive' });
    await expect(drive.getByRole('link')).toHaveText([
      'Da Nang',
      'Hoi An',
      'Hue',
      'Quang Tri',
      'Quang Binh',
    ]);
    for (const place of await drive.getByRole('link').all()) {
      await expect(place).toHaveAttribute('href', '/en/routes');
    }

    const callToAction = main.getByRole('heading', { level: 2, name: 'Plan your trip with us' });
    await expect(main.getByRole('listitem').filter({ hasText: 'WhatsApp' })).toBeVisible();
    const tops: number[] = [];
    for (const part of [
      breadcrumb,
      page.getByRole('heading', { level: 1 }),
      strengths.first(),
      main.getByRole('heading', { level: 2 }).first(),
      drive,
      callToAction,
    ]) {
      tops.push((await boxOf(part)).y);
    }
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
  });

  test('AC7 How booking works numbers its three steps, then has two cards of four lines each, then the channels', async ({
    page,
  }) => {
    const response = await page.goto('/en/how-booking-works');
    expect(response?.status()).toBe(200);
    const main = page.getByRole('main');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);

    const [steps, firstCard, secondCard] = [
      main.getByRole('region').nth(0),
      main.getByRole('region').nth(1),
      main.getByRole('region').nth(2),
    ];
    await expect(steps.locator('.ld-step__num')).toHaveText(['1', '2', '3']);
    await expect(steps.getByRole('heading', { level: 3 })).toHaveCount(3);
    for (const card of [firstCard, secondCard]) {
      await expect(card.getByRole('listitem')).toHaveCount(4);
      await expect(card.getByRole('heading', { level: 3 })).toHaveCount(4);
    }
    await expect(
      main.getByRole('heading', { level: 2, name: 'Start with one message' }),
    ).toBeVisible();
    await expect(main.getByRole('listitem').filter({ hasText: 'WhatsApp' })).toBeVisible();
  });

  test('AC8 the FAQ has its groups in their order, only its first question open, and the channels to ask on', async ({
    page,
  }) => {
    const response = await page.goto('/en/faq');
    expect(response?.status()).toBe(200);
    const main = page.getByRole('main');

    const chips = main.getByRole('navigation', { name: 'Groups of questions' }).getByRole('link');
    const groups = ['Booking', 'Prices and payment', 'Airport pickup', 'Cancellation and changes'];
    await expect(chips).toHaveText(groups);
    await expect(main.getByRole('heading', { level: 2 })).toHaveText([
      ...groups,
      'Still have a question?',
    ]);
    const open = await main
      .locator('details')
      .evaluateAll((items) => items.map((item) => (item as HTMLDetailsElement).open));
    expect(open.length).toBeGreaterThan(1);
    expect(open).toEqual(open.map((_, index) => index === 0));

    const ask = main.getByRole('complementary', { name: 'Still have a question?' });
    await expect(ask.getByRole('link', { name: /WhatsApp/ })).toBeVisible();
  });

  test('AC8 a chip of the FAQ goes to its group', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/en/faq');

    await page.getByRole('link', { name: 'Cancellation and changes', exact: true }).click();

    await expect(page).toHaveURL(/\/en\/faq#changes$/);
    await expect(
      page.getByRole('heading', { level: 2, name: 'Cancellation and changes' }),
    ).toBeInViewport();
  });

  for (const locale of LOCALES) {
    test(`AC31 the drafts of /${locale} say the terms of the SPEC: 24 hours, 30 and 60 minutes, 1–2 days ahead, cash in VND or USD`, async ({
      page,
    }) => {
      const textOf = async (name: PageName) => {
        const response = await page.goto(`/${locale}/${name}`);
        expect(response?.status(), name).toBe(200);
        // textContent also has the answers that are closed.
        return (await page.getByRole('main').textContent()) ?? '';
      };
      // The Chinese text writes the names of the currencies.
      const cash = (text: string, name: PageName) => {
        expect(text, name).toMatch(/VND|越南盾/);
        expect(text, name).toMatch(/USD|美元/);
      };

      const about = await textOf('about');
      for (const amount of ['30', '60']) expect(about, 'about').toContain(amount);
      cash(about, 'about');
      const how = await textOf('how-booking-works');
      expect(how, 'how-booking-works').toContain('24');
      cash(how, 'how-booking-works');
      const faq = await textOf('faq');
      for (const amount of ['24', '60']) expect(faq, 'faq').toContain(amount);
      expect(faq, 'faq').toMatch(/1\s?[–～à]\s?2/);
      cash(faq, 'faq');
    });
  }
});

test.describe('the FAQ with no JavaScript', () => {
  test.describe.configure({ timeout: 120_000 });
  test.use({ javaScriptEnabled: false });

  test('AC8 each question opens and closes with the mouse and with the keyboard', async ({
    page,
  }) => {
    await page.goto('/en/faq');
    const items = page.getByRole('main').locator('details');
    const answerOf = (index: number) => items.nth(index).locator('.ld-faq__answer');
    await expect(answerOf(0)).toBeVisible();
    await expect(answerOf(1)).toBeHidden();

    await questionsOf(page).nth(1).click();
    await expect(answerOf(1)).toBeVisible();
    // The questions open on their own: the first one stays open.
    await expect(answerOf(0)).toBeVisible();
    await questionsOf(page).nth(1).click();
    await expect(answerOf(1)).toBeHidden();

    await questionsOf(page).nth(2).focus();
    await page.keyboard.press('Enter');
    await expect(answerOf(2)).toBeVisible();
    await page.keyboard.press('Space');
    await expect(answerOf(2)).toBeHidden();
  });
});

test.describe('the channels of the pages on the seed @local', () => {
  test.beforeEach(waitForChannels);
  // The dev server compiles each page on its first request.
  test.describe.configure({ timeout: 180_000 });

  /** The channels of the call to action of About us and How booking works, or of "Still have a question?" of the FAQ. */
  const channelsOf = (page: Page) => page.getByRole('main').locator('.ld-chat');

  for (const locale of LOCALES) {
    test(`AC14 WhatsApp, Messenger and LINE of the three pages of /${locale} carry the message of the language with the brand`, async ({
      page,
    }) => {
      const { href, message } = linkExample(`WhatsApp with the message in ${locale}`);
      const text = encodeURIComponent(message ?? '');

      for (const name of PAGES) {
        await page.goto(`/${locale}/${name}`);
        const linkOf = (app: string) =>
          channelsOf(page).getByRole('link', { name: app, exact: true });

        await expect(linkOf('WhatsApp'), name).toHaveAttribute('href', href);
        await expect(linkOf('Messenger'), name).toHaveAttribute(
          'href',
          `https://m.me/lanterndrivers.test?text=${text}`,
        );
        await expect(linkOf('LINE'), name).toHaveAttribute(
          'href',
          `https://line.me/R/oaMessage/%40lanterndrivers.test/?${text}`,
        );
      }
    });
  }

  test('AC14 on a computer, WhatsApp and Messenger of the three pages of /ko open with the Korean message, and LINE opens the page of the account', async ({
    page,
  }) => {
    await stubChats(page.context());
    const whatsApp = linkExample('WhatsApp with the message in ko');
    const messenger = linkExample('Messenger with the message in ko');
    const line = linkExample(
      'LINE with the message in ko, and its page with a QR code for a computer',
    );

    for (const name of PAGES) {
      await openHydrated(page, `/ko/${name}`, 30_000);
      const linkOf = (app: string) =>
        channelsOf(page).getByRole('link', { name: app, exact: true });

      await clickChat(page, linkOf('WhatsApp'), whatsApp.href);
      await clickChat(page, linkOf('Messenger'), messenger.href);
      await clickChat(page, linkOf('LINE'), line.desktopHref);
    }
  });
});

test.describe('the questions and the SEO of the drafts @local', () => {
  test.describe.configure({ timeout: 120_000 });

  test('AC9 /fr/faq has neither the question that is off nor the one only in English, which /en/faq shows', async ({
    page,
  }) => {
    await page.goto('/en/faq');
    await expect(
      questionsOf(page).filter({ hasText: 'Can I change the pickup time?' }),
    ).toHaveCount(1);
    await expect(questionsOf(page).filter({ hasText: 'Do I need to pay a deposit?' })).toHaveCount(
      0,
    );
    const inEnglish = await questionsOf(page).count();

    await page.goto('/fr/faq');
    await expect(questionsOf(page).filter({ hasText: /Can I change|acompte/ })).toHaveCount(0);
    await expect(questionsOf(page)).toHaveCount(inEnglish - 1);
    await expect(page.locator('main [lang]')).toHaveCount(0);
  });

  for (const locale of ['en', 'vi'] as const) {
    for (const name of PAGES) {
      test(`AC28 /${locale}/${name} has the title, meta description, H1 and H2 of the SPEC, and one JSON-LD with a breadcrumb of two steps`, async ({
        request,
        baseURL,
      }) => {
        const origin = originOf(baseURL);
        const url = `${origin}/${locale}/${name}`;
        const { status, html } = await htmlOf(request, `/${locale}/${name}`);
        const head = headOf(html);
        const copy = SEO[locale][name];

        expect(status).toBe(200);
        expect(titlesOf(head)).toEqual([`${copy.title} · Lantern Drivers`]);
        expect(metaContents(head, 'description')).toEqual([copy.description]);
        expect(metaContents(head, 'og:title')).toEqual([copy.title]);
        expect(metaContents(head, 'og:description')).toEqual([copy.description]);
        expect(metaContents(head, 'robots').join()).not.toContain('noindex');
        const headings = headingsOf(html);
        expect(headings.filter(({ level }) => level === 1).map(({ text }) => text)).toEqual([
          copy.h1,
        ]);
        expect(headings.filter(({ level }) => level === 2).map(({ text }) => text)).toEqual(
          copy.h2,
        );

        const graph = graphOf(html);
        expect(graph.map((node) => node['@type'])).toEqual([
          'Organization',
          'WebSite',
          name === 'about' ? 'AboutPage' : 'WebPage',
          'BreadcrumbList',
        ]);
        expect(graph[2]).toMatchObject({
          url,
          name: copy.title,
          description: copy.description,
          inLanguage: locale,
          breadcrumb: { '@id': `${url}#breadcrumb` },
        });
        expect(graph[3]).toMatchObject({
          itemListElement: [
            {
              position: 1,
              name: locale === 'en' ? 'Home' : 'Trang chủ',
              item: `${origin}/${locale}`,
            },
            { position: 2, name: copy.name, item: url },
          ],
        });
        expect(JSON.stringify(graph)).not.toMatch(/FAQPage|QAPage|HowTo|aggregateRating/);
      });
    }
  }

  test('AC28 each version of the three pages has its own title and description, its canonical, its hreflang and its URL in Open Graph', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const titles: string[] = [];
    const descriptions: string[] = [];
    for (const name of PAGES) {
      const versions = {
        ...Object.fromEntries(
          LOCALES.map((locale) => [tagOf(locale), `${origin}/${locale}/${name}`]),
        ),
        'x-default': `${origin}/en/${name}`,
      };
      for (const locale of LOCALES) {
        const url = `${origin}/${locale}/${name}`;
        const { status, html } = await htmlOf(request, `/${locale}/${name}`);
        const head = headOf(html);

        expect(status, url).toBe(200);
        expect(html, url).toMatch(new RegExp(`<html[^>]* lang="${tagOf(locale)}"`));
        expect(linksOf(head), url).toEqual({ canonical: [url], hreflang: versions });
        expect(metaContents(head, 'og:url'), url).toEqual([url]);
        expect(metaContents(head, 'og:image'), url).toHaveLength(1);
        titles.push(...titlesOf(head));
        descriptions.push(...metaContents(head, 'description'));
      }
    }

    expect(new Set(titles).size).toBe(PAGES.length * LOCALES.length);
    expect(new Set(descriptions).size).toBe(PAGES.length * LOCALES.length);
  });

  test('AC28 the sitemap has the three pages in the six languages, each with its versions and x-default', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const { status, html: xml } = await htmlOf(request, '/sitemap.xml');
    expect(status).toBe(200);
    const urls = sitemapUrlsOf(xml);

    for (const name of PAGES) {
      const pages = urls.filter(({ loc }) => loc.endsWith(`/${name}`));
      expect(pages.map(({ loc }) => loc)).toEqual(
        LOCALES.map((locale) => `${origin}/${locale}/${name}`),
      );
      for (const { loc, links } of pages) {
        expect(links, loc).toEqual({
          ...Object.fromEntries(
            LOCALES.map((locale) => [tagOf(locale), `${origin}/${locale}/${name}`]),
          ),
          'x-default': `${origin}/en/${name}`,
        });
      }
    }
  });
});

// A web of its own on a stub api, with the indexing flag on: the steps below run in order on the same server. The stub
// answers the information pages, the FAQ and the holiday theme as the test chooses, from the drafts of the api this
// machine starts, and passes every other request on to that api.
const PORTS = STUB_SITE_PORTS.faq;
const WEB_URL = `http://localhost:${PORTS.web}`;

interface ImageRef {
  key: string;
  width: number;
  height: number;
}

/** An answer of `GET /api/v1/info-pages/{page}?locale=`. */
interface InfoPage {
  locale: string;
  contentLocale: string;
  locales: string[];
  title: string;
  body: string;
  image: ImageRef | null;
}

/** An answer of `GET /api/v1/faq?locale=`. */
interface Faq {
  locale: string;
  contentLocale: string;
  locales: string[];
  items: { id: string; group: string; question: string; answer: string }[];
}

/** The text of AC6: a lead, and a section with a quote. */
const AC6_BODY = [
  'The lead of the test.',
  '',
  '## Section of the test',
  '',
  'A paragraph.',
  '',
  '> A quoted line',
].join('\n');

/** The text of AC7: neither section has a `###`. */
const AC7_BODY = [
  'The lead of the test.',
  '',
  '## Steps with no step',
  '',
  'Words of the first section.',
  '',
  '## Card with no line',
  '',
  'Words of the second section.',
  '',
  '- a line of a list',
].join('\n');

test.describe('the pages on a stub api with the indexing flag on @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 600_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;
  let photo: ImageRef | undefined;
  const drafts = new Map<string, InfoPage>();
  const questions = new Map<string, Faq>();

  /** The draft of a page in a language, as the api of this machine answers it. */
  function draftOf(locale: string, page: string): InfoPage {
    const draft = drafts.get(`${page}/${locale}`);
    if (!draft) throw new Error(`no draft of ${page} in ${locale}`);
    return draft;
  }

  /** The questions in a language, as the api of this machine answers them. */
  function faqOf(locale: string): Faq {
    const faq = questions.get(locale);
    if (!faq) throw new Error(`no question in ${locale}`);
    return faq;
  }

  /** The questions with none that shows in French: the api answers the English ones (AC9). */
  function withNoFrenchQuestion(locale: string): Faq {
    const inLocales = faqOf(locale).locales.filter((code) => code !== 'fr');
    return locale === 'fr'
      ? { ...faqOf('en'), locale, contentLocale: 'en', locales: inLocales }
      : { ...faqOf(locale), locales: inLocales };
  }

  const settingsWith = (holidayTheme: 'default' | 'christmas') => ({
    brandName: 'Lantern Drivers',
    holidayTheme,
    contactChannels: { whatsapp: '15555550100', phone: '15555550102' },
    updatedAt: '2026-12-26T10:00:00Z',
  });

  async function answerOf<T>(path: string): Promise<T> {
    const response = await fetch(`${API_URL}${path}`);
    expect(response.status, path).toBe(200);
    return (await response.json()) as T;
  }

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    for (const locale of LOCALES) {
      questions.set(locale, await answerOf<Faq>(`/api/v1/faq?locale=${locale}`));
      for (const page of [
        'about',
        'how-booking-works',
        'cancellation-policy',
        'privacy-policy',
        'terms',
      ]) {
        drafts.set(
          `${page}/${locale}`,
          await answerOf<InfoPage>(`/api/v1/info-pages/${page}?locale=${locale}`),
        );
      }
    }
    // A photo the api of this machine serves: the cover of a route of its seed.
    const { routes } = await answerOf<{ routes: { coverImage: ImageRef | null }[] }>(
      '/api/v1/routes?locale=en',
    );
    photo = routes.find(({ coverImage }) => coverImage !== null)?.coverImage ?? undefined;

    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api, API_URL);
    api.setMode({ kind: 'answer', body: settingsWith('default') });
    api.setInfoPageMode({ kind: 'hang' });
    api.setFaqMode({ kind: 'hang' });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS, { SITE_INDEXING: 'true' });
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** Calls the webhook of the web as the api does after a change, with the tag of what changed. */
  async function revalidate(request: APIRequestContext, tag: string): Promise<void> {
    const webhook = await request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: [tag] },
    });
    expect(webhook.status()).toBe(200);
  }

  /** Waits until the HTML of a page has a text: the 30 seconds the web may take after the webhook. */
  async function waitForText(request: APIRequestContext, path: string, text: string) {
    await expect
      .poll(async () => (await htmlOf(request, `${WEB_URL}${path}`)).html, { timeout: 30_000 })
      .toContain(text);
  }

  /** The locales of a page in the sitemap, by the first part of their path. */
  async function sitemapLocalesOf(request: APIRequestContext, name: PageName): Promise<string[]> {
    const { status, html: xml } = await htmlOf(request, `${WEB_URL}/sitemap.xml`);
    expect(status).toBe(200);
    return sitemapUrlsOf(xml)
      .filter(({ loc }) => loc.endsWith(`/${name}`))
      .map(({ loc }) => new URL(loc).pathname.split('/')[1] ?? '');
  }

  test('NFR4 answers 500 with noindex while the web has never read the text of a page or the questions', async ({
    request,
  }) => {
    for (const name of PAGES) {
      const { status, html } = await htmlOf(request, `${WEB_URL}/en/${name}`);
      expect(status, name).toBe(500);
      expect(html, name).toMatch(/<meta name="robots" content="[^"]*noindex/);
    }
  });

  test('AC6 the photo of the admin is 4:5 on the right of the text at 1440 px, 4:3 under it at 390 px, and the shared image of the page', async ({
    page,
    request,
  }) => {
    if (!photo) throw new Error('no route of the seed has a cover');
    const { key, width, height } = photo;
    api?.setFaqMode({ kind: 'answer', bodyOf: faqOf });
    api?.setInfoPageMode({
      kind: 'answer',
      bodyOf: (locale, code) =>
        code === 'about'
          ? { ...draftOf(locale, code), body: AC6_BODY, image: { key, width, height } }
          : draftOf(locale, code),
    });
    await revalidate(request, 'info-pages');
    await waitForText(request, '/en/about', 'Section of the test');

    const { html } = await htmlOf(request, `${WEB_URL}/en/about`);
    const image = `${WEB_URL}/media/${key}.jpg`;
    expect(metaContents(headOf(html), 'og:image')).toEqual([image]);
    expect(metaContents(headOf(html), 'og:image:alt')).toEqual(['Our drivers with their cars']);
    const graph = graphOf(html);
    const photoId = `${WEB_URL}/en/about#primaryimage`;
    expect(nodeOf(graph, 'AboutPage')).toMatchObject({
      about: { '@id': nodeOf(graph, 'Organization')?.['@id'] },
      primaryImageOfPage: { '@id': photoId },
    });
    expect(nodeOf(graph, 'ImageObject')).toMatchObject({
      '@id': photoId,
      url: image,
      width,
      height,
    });

    await page.setViewportSize(DESKTOP);
    await page.goto(`${WEB_URL}/en/about`);
    const main = page.getByRole('main');
    const shown = main.getByRole('img', { name: 'Our drivers with their cars' });
    await expect
      .poll(() => shown.evaluate((element) => (element as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    await expect(main.getByRole('blockquote')).toHaveText('A quoted line');
    const lead = main.getByText('The lead of the test.');

    const wide = await boxOf(shown);
    const besideLead = await boxOf(lead);
    expect(wide.width / wide.height).toBeCloseTo(4 / 5, 1);
    expect(wide.x).toBeGreaterThan(besideLead.x + besideLead.width);

    await page.setViewportSize(PHONE);
    const narrow = await boxOf(shown);
    const overPhoto = await boxOf(lead);
    expect(narrow.width / narrow.height).toBeCloseTo(4 / 3, 1);
    expect(narrow.y).toBeGreaterThan(overPhoto.y + overPhoto.height - 1);
    expect((await boxOf(main.locator('.ld-trust-strip'))).y).toBeGreaterThan(
      narrow.y + narrow.height,
    );
  });

  test('AC7 a section with no ### shows its words as plain text, and none is lost', async ({
    page,
    request,
  }) => {
    api?.setInfoPageMode({
      kind: 'answer',
      bodyOf: (locale, code) =>
        code === 'how-booking-works'
          ? { ...draftOf(locale, code), body: AC7_BODY }
          : draftOf(locale, code),
    });
    await revalidate(request, 'info-pages');
    await waitForText(request, '/en/how-booking-works', 'Steps with no step');

    await page.goto(`${WEB_URL}/en/how-booking-works`);
    const main = page.getByRole('main');
    await expect(main.locator('ol.ld-steps')).toHaveCount(0);
    for (const words of [
      'The lead of the test.',
      'Words of the first section.',
      'Words of the second section.',
      'a line of a list',
    ]) {
      await expect(main.getByText(words, { exact: true })).toBeVisible();
    }
  });

  test('AC6 with no photo, About us has a band of colour in its place and no image', async ({
    page,
    request,
  }) => {
    api?.setInfoPageMode({ kind: 'answer', bodyOf: draftOf });
    await revalidate(request, 'info-pages');
    await waitForText(request, '/en/about', 'How we look after your trip');

    await page.setViewportSize(DESKTOP);
    await page.goto(`${WEB_URL}/en/about`);
    const main = page.getByRole('main');
    await expect(main.getByRole('img')).toHaveCount(0);
    // The band stands beside the H1, in the frame of the photo.
    const h1 = main.getByRole('heading', { level: 1 });
    const band = await boxOf(main.locator('span[aria-hidden="true"]').first());
    expect(band.width / band.height).toBeCloseTo(4 / 5, 1);
    expect(band.x).toBeGreaterThan((await boxOf(h1)).x);
  });

  test('AC5 AC9 About us with no Japanese text and the FAQ with no French question answer 200 in English, noindex, in no sitemap or hreflang', async ({
    page,
    request,
  }) => {
    api?.setInfoPageMode({
      kind: 'answer',
      bodyOf: (locale, code) => {
        const inLocales = draftOf(locale, code).locales.filter((other) => other !== 'ja');
        if (code !== 'about') return draftOf(locale, code);
        return locale === 'ja'
          ? { ...draftOf('en', code), locale, contentLocale: 'en', locales: inLocales }
          : { ...draftOf(locale, code), locales: inLocales };
      },
    });
    api?.setFaqMode({ kind: 'answer', bodyOf: withNoFrenchQuestion });
    await revalidate(request, 'info-pages');
    await waitForText(request, '/ja/about', 'How we look after your trip');
    await waitForText(request, '/fr/faq', 'How do I book a car?');

    for (const path of ['/ja/about', '/fr/faq']) {
      const { status, html } = await htmlOf(request, `${WEB_URL}${path}`);
      const head = headOf(html);
      expect(status, path).toBe(200);
      expect(metaContents(head, 'robots'), path).toEqual(['noindex, follow']);
      expect(linksOf(head), path).toEqual({ canonical: [], hreflang: {} });
      expect(
        graphOf(html).map((node) => node['@type']),
        path,
      ).toEqual(['Organization', 'WebSite']);
    }
    expect(await sitemapLocalesOf(request, 'about')).toEqual(['en', 'vi', 'ko', 'zh', 'fr']);
    expect(await sitemapLocalesOf(request, 'faq')).toEqual(['en', 'vi', 'ko', 'zh', 'ja']);
    const english = headOf((await htmlOf(request, `${WEB_URL}/en/faq`)).html);
    expect(Object.keys(linksOf(english).hreflang)).not.toContain('fr');

    await page.goto(`${WEB_URL}/ja/about`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'en');
    await page.goto(`${WEB_URL}/fr/faq`);
    // The strings of the web stay in French, and the questions are marked as English.
    const messages = readMessages(dirname(test.info().project.testDir), 'fr');
    const { faq } = messages.InfoPages as { faq: Record<string, string> };
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(faq.title ?? '');
    await expect(page.locator('main [lang="en"] details')).toHaveCount(faqOf('en').items.length);
  });

  test('AC9 within 30 seconds of the first French question, the page shows it, loses noindex and joins the sitemap', async ({
    request,
  }) => {
    api?.setInfoPageMode({ kind: 'answer', bodyOf: draftOf });
    api?.setFaqMode({ kind: 'answer', bodyOf: faqOf });
    await revalidate(request, 'info-pages');

    await expect
      .poll(
        async () => {
          const head = headOf((await htmlOf(request, `${WEB_URL}/fr/faq`)).html);
          return metaContents(head, 'robots').length;
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toBe(0);
    expect(await sitemapLocalesOf(request, 'faq')).toEqual([...LOCALES]);
  });

  test('NFR4 keeps the last good questions when the api then fails', async ({ request }) => {
    // The page itself reads the questions of the api, not the sitemap: each route keeps its own last good answer.
    await revalidate(request, 'info-pages');
    await waitForText(request, '/en/faq', 'How do I book a car?');

    api?.setFaqMode({ kind: 'answer', bodyOf: () => null });
    await revalidate(request, 'info-pages');
    // The first request after the webhook may still serve the questions it had: read the page twice.
    await htmlOf(request, `${WEB_URL}/en/faq`);
    const { status, html } = await htmlOf(request, `${WEB_URL}/en/faq`);

    expect(status).toBe(200);
    expect(html).toContain('How do I book a car?');

    api?.setFaqMode({ kind: 'answer', bodyOf: faqOf });
    await revalidate(request, 'info-pages');
  });

  for (const { holiday, mode } of [
    { holiday: 'default', mode: 'light' },
    { holiday: 'default', mode: 'dark' },
    { holiday: 'christmas', mode: 'light' },
    { holiday: 'christmas', mode: 'dark' },
  ] as const) {
    test(`AC27 axe finds no violation on the three pages, ${holiday} ${mode}, on a phone and a desktop`, async ({
      page,
      request,
    }) => {
      api?.setMode({ kind: 'answer', body: settingsWith(holiday) });
      await revalidate(request, 'holiday-theme');
      await expect
        .poll(async () => (await htmlOf(request, `${WEB_URL}/en`)).html, {
          timeout: 30_000,
          intervals: [1_000],
        })
        .toMatch(new RegExp(`<html[^>]*\\sdata-holiday="${holiday}"`));

      await page.emulateMedia({ colorScheme: mode });
      for (const viewport of [PHONE, DESKTOP]) {
        await page.setViewportSize(viewport);
        for (const name of PAGES) {
          await page.goto(`${WEB_URL}/en/${name}`);
          await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
          await expect(page.locator('html')).toHaveAttribute('data-holiday', holiday);
          const { violations } = await scanWcag(page);
          expect(
            violations.map(({ id, nodes }) => ({
              rule: id,
              targets: nodes.map((node) => node.target.join(' ')),
            })),
            `${name} at ${viewport.width} px`,
          ).toEqual([]);
        }
      }
    });
  }

  for (const locale of LOCALES) {
    test(`AC27 at 390 px, the three pages of /${locale} do not scroll sideways, cut no text and have touch targets of 44 px`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE);
      for (const name of PAGES) {
        await page.goto(`${WEB_URL}/${locale}/${name}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        // Every answer open, the first one of the page as it came, so that its text counts too.
        const questions = questionsOf(page);
        for (let index = 1; index < (await questions.count()); index += 1) {
          await questions.nth(index).click();
        }
        await expect(page.locator('main details:not([open])')).toHaveCount(0);
        expect.soft(await scrollsSideways(page), name).toBe(false);
        expect.soft(await cutTexts(page), name).toEqual([]);
        // A link inside a sentence is as high as its line (WCAG 2.5.8): only the controls around the text count.
        const inText = await page.locator('main p a').allInnerTexts();
        const small = await smallTargets(page);
        expect
          .soft(
            small.filter(({ name: control }) => !inText.includes(control)),
            name,
          )
          .toEqual([]);
      }
    });
  }

  for (const viewport of [PHONE, DESKTOP]) {
    test(`AC27 at ${viewport.width} px, the keyboard reaches every control of the three pages, with a focus ring`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      for (const name of PAGES) {
        await page.goto(`${WEB_URL}/en/${name}`);
        await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(
          1,
          { timeout: 30_000 },
        );
        const { withoutRing, unreached } = await keyboardPass(page);
        expect.soft(unreached, name).toEqual([]);
        expect.soft(withoutRing, name).toEqual([]);
      }
    });
  }
});
