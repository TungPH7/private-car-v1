import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';
import { gzipSync } from 'node:zlib';

import { expect, type Page } from '@playwright/test';

import { scanWcag } from './support/axe';
import { collectErrors } from './support/engines';
import { test } from './support/fixtures';
import { headingsOf, headOf, htmlOf, metaContents, tagsOf } from './support/html';
import { stubPhotos } from './support/journey-data';
import {
  cutTexts,
  keyboardPass,
  leaves,
  plain,
  readMessages,
  sidewaysScrollers,
  smallTargets,
  textsOf,
} from './support/page-checks';
import { pricesOf, sidewaysScroll } from './support/price-layout';
import {
  ADMIN_TEXTS,
  ROUTE_SLUGS,
  routeDetailOf,
  routeListOf,
  STUB_SETTINGS,
} from './support/route-data';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-140 (Story PCAR-150). The whole route page (USR-ROUT02) in the six languages, and with every way to read it:
// its strings are those of the two tables of the SPEC, with no raw key, no English and no sideways scroll (AC22); axe,
// the headings, the keyboard and the touch targets, in the four combinations of the theme and the mode, on a route with
// every block and on one with little data (AC23); a screen of 320 px and text at 200% (NFR11); the pages that share
// components with it keep their look (AC24); and what the checks of CI measure starts right: the cover is the LCP,
// nothing moves, and the CSS stays in its budget (AC25, NFR4). The scores of AC25 are those of `perf:lighthouse` and
// `perf:smoothness`, a check of each PR.
//
// Tagged @local: the pages run on a web of their own. Its stub api answers the routes of support/route-data.ts and the
// theme of the test, and passes the day trips and the hourly packages on to the api this machine starts, with its seed.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;
const PORTS = STUB_SITE_PORTS.routeLanguages;
const WEB_URL = `http://localhost:${PORTS.web}`;

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

const LOCALES = ['en', 'vi', 'fr', 'ja', 'ko', 'zh'] as const;
type Locale = (typeof LOCALES)[number];

/** U+202F, before "?" and ":" in French. */
const NNBSP = '\u202f';

/** What the page of the full route, Da Nang Airport to Hoi An, writes from the first table of the SPEC. */
interface PageStrings {
  readonly perCar: string;
  /** "On this page", then its rows. */
  readonly contents: readonly [string, ...string[]];
  readonly stopsLead: string;
  readonly start: string;
  readonly arrive: string;
  readonly stops: readonly string[];
}

const STRINGS: Readonly<Record<Locale, PageStrings>> = {
  en: {
    perCar: 'per car',
    contents: [
      'On this page',
      'Prices',
      "What's included",
      'Airport pickup',
      'Stops along the way',
      'More routes',
    ],
    stopsLead: 'In the order you pass them, from Da Nang Airport to Hoi An.',
    start: 'Start',
    arrive: 'Arrive',
    stops: ['Stop 1 of 3', 'Stop 2 of 3', 'Stop 3 of 3'],
  },
  vi: {
    perCar: 'mỗi xe',
    contents: [
      'Trong trang này',
      'Giá xe',
      'Giá đã gồm gì',
      'Đón sân bay',
      'Điểm dừng dọc đường',
      'Các tuyến khác',
    ],
    stopsLead: 'Theo thứ tự xe đi qua, từ Sân bay Đà Nẵng đến Hội An.',
    start: 'Điểm đi',
    arrive: 'Điểm đến',
    stops: ['Điểm dừng 1/3', 'Điểm dừng 2/3', 'Điểm dừng 3/3'],
  },
  fr: {
    perCar: 'par voiture',
    contents: [
      'Sur cette page',
      'Tarifs',
      'Ce qui est inclus',
      'Accueil à l’aéroport',
      'Arrêts en chemin',
      'Autres trajets',
    ],
    stopsLead: 'Dans l’ordre de votre passage (Aéroport de Da Nang – Hoi An).',
    start: 'Départ',
    arrive: 'Arrivée',
    stops: ['Arrêt 1 sur 3', 'Arrêt 2 sur 3', 'Arrêt 3 sur 3'],
  },
  ja: {
    perCar: '1台あたり',
    contents: [
      'このページの内容',
      '料金',
      '料金に含まれるもの',
      '空港お出迎え',
      '途中の立ち寄り先',
      'その他のルート',
    ],
    stopsLead: 'ダナン空港からホイアンまで、通過する順にご案内します。',
    start: '出発',
    arrive: '到着',
    stops: ['立ち寄り先 1/3', '立ち寄り先 2/3', '立ち寄り先 3/3'],
  },
  ko: {
    perCar: '차량당',
    contents: [
      '이 페이지의 내용',
      '요금',
      '요금 포함 사항',
      '공항 픽업',
      '가는 길의 정차 지점',
      '다른 노선',
    ],
    stopsLead: '다낭 공항에서 호이안까지, 지나가는 순서대로입니다.',
    start: '출발',
    arrive: '도착',
    stops: ['정차 지점 1/3', '정차 지점 2/3', '정차 지점 3/3'],
  },
  zh: {
    perCar: '每车',
    contents: ['本页内容', '价格', '价格包含什么', '机场接机', '沿途停靠点', '更多路线'],
    stopsLead: '从岘港机场到会安，按途经顺序排列。',
    start: '出发',
    arrive: '到达',
    stops: ['第1站，共3站', '第2站，共3站', '第3站，共3站'],
  },
};

/** The two routes of AC23, and the widest page: long names, 20 stops and prices of eight digits. */
const FULL_AND_SPARSE = [ROUTE_SLUGS.full, ROUTE_SLUGS.sparse] as const;
const CHECKED_SLUGS = [...FULL_AND_SPARSE, ROUTE_SLUGS.longNames] as const;

const pathOf = (slug: string, locale: Locale = 'en') => `/${locale}/routes/${slug}`;

/** The seed of the api has this day trip in every language, with an itinerary, two lists and other day trips. */
const TOUR_PATH = '/en/day-trips/hue-dmz-tour';

const photo = (digit: string) => ({ key: digit.repeat(32), width: 1200, height: 800 });

/**
 * The route with every block has a cover, a photo of its first stop, and the text of the admin in the language of the page
 * here; the other routes have none of them.
 */
function detailOf(locale: string, slug: string) {
  const page = routeDetailOf(locale, slug);
  if (page === null || slug !== ROUTE_SLUGS.full) return page;
  const stops = page.route.stops.map((stop, index) =>
    index === 0 ? { ...stop, image: photo('5') } : stop,
  );
  return {
    ...page,
    route: { ...page.route, ...ADMIN_TEXTS[locale], coverImage: photo('4'), stops },
  };
}

/** The site settings of the stub api: the chat channels, and the holiday theme. */
const settingsWith = (holidayTheme: 'default' | 'christmas') => ({
  ...STUB_SETTINGS,
  holidayTheme,
  contactChannels: { ...STUB_SETTINGS.contactChannels, zalo: '15555550101' },
});

/** The holiday theme on the <html> of the response, as the server rendered it. */
async function holidayOf(page: Page): Promise<string | undefined> {
  const { html } = await htmlOf(page.request, `${WEB_URL}${pathOf(ROUTE_SLUGS.full)}`);
  return /<html[^>]*\sdata-holiday="([^"]*)"/.exec(html)?.[1];
}

/** Doubles the text of the page, as a browser whose text size is set to 200% does; the screen stays as wide. */
const doubleText = (page: Page) => page.addStyleTag({ content: ':root { font-size: 200%; }' });

test.describe('the whole route page @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 600_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;
  let webDir = '';

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api, API_URL);
    api.setMode({ kind: 'answer', body: settingsWith('default') });
    api.setRouteListMode({ kind: 'answer', bodyOf: routeListOf });
    api.setRouteMode({ kind: 'answer', bodyOf: detailOf });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS);
  });

  test.beforeEach(async ({ page }) => {
    await stubPhotos(page, webDir);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  async function open(page: Page, path: string): Promise<void> {
    const response = await page.goto(`${WEB_URL}${path}`);
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
  }

  for (const locale of LOCALES) {
    test(`AC22 /${locale} writes the strings of the table of the SPEC`, async ({ page }) => {
      const strings = STRINGS[locale];
      await page.setViewportSize(DESKTOP);
      await open(page, pathOf(ROUTE_SLUGS.full, locale));

      const main = page.getByRole('main');
      const from = main.getByRole('heading', { level: 1 }).locator('xpath=following-sibling::p[1]');
      await expect(from).toContainText(` ${strings.perCar}`);
      const [title, ...rows] = strings.contents;
      const contents = main.getByRole('navigation', { name: title, exact: true });
      await expect(contents.getByText(title, { exact: true })).toBeVisible();
      await expect(contents.getByRole('link')).toHaveText(rows);

      const stops = page.locator('#stops');
      await expect(stops.getByText(strings.stopsLead, { exact: true })).toBeVisible();
      const items = stops.getByRole('listitem');
      await expect(items.first().getByText(strings.start, { exact: true })).toBeVisible();
      await expect(items.last().getByText(strings.arrive, { exact: true })).toBeVisible();
      for (const [index, label] of strings.stops.entries()) {
        await expect(items.nth(index + 1).getByText(label, { exact: true })).toBeVisible();
      }
    });

    test(`AC22 /${locale} shows no raw key${locale === 'en' ? '' : ' and no English string'}, and does not scroll sideways at 390 px`, async ({
      page,
    }) => {
      const english = leaves(readMessages(webDir, 'en'));
      const keys = english.map(([key]) => key);
      const own = new Map(leaves(readMessages(webDir, locale)));
      // The strings of en.json that this language writes differently: the others are proper names, such as WhatsApp.
      const englishOnly = new Set(
        english.filter(([key, text]) => own.get(key) !== text).map(([, text]) => plain(text)),
      );
      await page.setViewportSize(PHONE);

      for (const slug of CHECKED_SLUGS) {
        const errors = collectErrors(page);
        await open(page, pathOf(slug, locale));

        const texts = await textsOf(page);
        expect(
          texts.filter((text) => keys.some((key) => text.includes(key))),
          slug,
        ).toEqual([]);
        // A message with no value for one of its parts shows the braces of that part.
        expect(
          texts.filter((text) => /[{}]/.test(text)),
          slug,
        ).toEqual([]);
        // The text of the stops is English in every language of the stub, as in "Marble Mountains".
        const ofAdmin = JSON.stringify(detailOf(locale, slug));
        expect(
          texts.filter((text) => englishOnly.has(text) && !ofAdmin.includes(`"${text}"`)),
          slug,
        ).toEqual([]);
        expect(await sidewaysScroll(page), slug).toBe(0);
        expect(errors, slug).toEqual([]);
      }
    });
  }

  test('AC22 on /fr, the rewritten strings name each place on its own, with no "de Aéroport"', async ({
    page,
  }) => {
    await open(page, pathOf(ROUTE_SLUGS.full, 'fr'));

    const h2s = await page.getByRole('main').getByRole('heading', { level: 2 }).allTextContents();
    expect(h2s).toEqual([
      `Prix${NNBSP}: Aéroport de Da Nang – Hoi An`,
      'Ce qui est inclus',
      `Prise en charge${NNBSP}: Aéroport de Da Nang`,
      'Arrêts en chemin',
      'Autres trajets, départ Aéroport de Da Nang',
      `Prêt à réserver${NNBSP}? Écrivez-nous.`,
    ]);
    await expect(
      page.getByText(
        `Voiture privée, trajet Aéroport de Da Nang – Hoi An${NNBSP}: ≈ 50 minutes, 35 km. Prix fixe à partir de 1${NNBSP}300${NNBSP}000\u00a0VND (~$50) par voiture, en voiture de 4 ou 7 places.`,
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      page.getByAltText('Trajet en voiture privée Aéroport de Da Nang – Hoi An', { exact: true }),
    ).toBeVisible();
    await expect(page.locator('.ld-chip', { hasText: 'Accueil à l’aéroport' })).toBeVisible();

    // The airport as the origin, as the destination and with a long name; the head and the JSON-LD too.
    for (const slug of [ROUTE_SLUGS.full, ROUTE_SLUGS.wayBack, ROUTE_SLUGS.longNames]) {
      const { html } = await htmlOf(page.request, `${WEB_URL}${pathOf(slug, 'fr')}`);
      expect(html, slug).toContain('Aéroport');
      expect(html, slug).not.toMatch(/\bd(e|u) Aéroport/);
    }
  });

  test('AC22 on /fr, og:image:alt is the new alternative of the cover', async ({ request }) => {
    const { html } = await htmlOf(request, `${WEB_URL}${pathOf(ROUTE_SLUGS.full, 'fr')}`);

    expect(metaContents(headOf(html), 'og:image:alt')).toEqual([
      'Trajet en voiture privée Aéroport de Da Nang – Hoi An',
    ]);
  });

  const COMBINATIONS = [
    { holiday: 'christmas', mode: 'light' },
    { holiday: 'christmas', mode: 'dark' },
    { holiday: 'default', mode: 'light' },
    { holiday: 'default', mode: 'dark' },
  ] as const;

  for (const { holiday, mode } of COMBINATIONS) {
    test(`AC23 axe finds no violation, ${holiday} ${mode}, with every block and with little data, on a phone and a desktop`, async ({
      page,
    }) => {
      api?.setMode({ kind: 'answer', body: settingsWith(holiday) });
      const webhook = await page.request.post(`${WEB_URL}/api/revalidate`, {
        headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
        data: { tags: ['holiday-theme'] },
      });
      expect(webhook.status()).toBe(200);
      await expect
        .poll(() => holidayOf(page), { timeout: 30_000, intervals: [1_000] })
        .toBe(holiday);
      // The photos of the stops are clear at once, so axe reads every text on its own background.
      await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });

      for (const viewport of [PHONE, DESKTOP]) {
        await page.setViewportSize(viewport);
        for (const slug of FULL_AND_SPARSE) {
          await open(page, pathOf(slug));
          await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
          await expect(page.locator('html')).toHaveAttribute('data-holiday', holiday);
          const { violations } = await scanWcag(page);
          expect(
            violations.map(({ id, nodes }) => ({
              rule: id,
              targets: nodes.map((node) => node.target.join(' ')),
            })),
            `${slug} at ${viewport.width} px`,
          ).toEqual([]);
        }
      }
    });
  }

  test('AC23 the page has one H1, then the headings of the outline, with no level skipped', async ({
    request,
  }) => {
    const outlineOf = async (slug: string) => {
      const { html } = await htmlOf(request, `${WEB_URL}${pathOf(slug)}`);
      const headings = headingsOf(html);
      expect(headings.filter(({ level }) => level === 1)).toHaveLength(1);
      headings.forEach(({ level, text }, index) => {
        expect(level, text).toBeLessThanOrEqual((headings[index - 1]?.level ?? 0) + 1);
      });
      const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
      return headingsOf(main).map(({ level, text }) => `H${level} ${text}`);
    };

    expect(await outlineOf(ROUTE_SLUGS.full)).toEqual([
      'H1 Da Nang Airport to Hoi An private car',
      'H2 Prices: Da Nang Airport to Hoi An',
      "H2 What's included",
      'H3 Included',
      'H3 Not included',
      'H2 Pickup at Da Nang Airport',
      'H3 Where your driver waits',
      'H3 How long we wait',
      'H3 If your flight is late',
      'H2 Stops along the way',
      'H3 Marble Mountains',
      'H3 My Khe Beach',
      'H3 Tra Que Village',
      'H2 More routes from Da Nang Airport',
      'H3 Da Nang Airport → Hue',
      'H3 Da Nang Airport → Da Nang',
      'H3 Da Nang Airport → Lang Co',
      'H2 Ready to book? Message us.',
    ]);
    expect(await outlineOf(ROUTE_SLUGS.sparse)).toEqual([
      'H1 Da Nang to Lang Co private car',
      'H2 Prices: Da Nang to Lang Co',
      'H2 Ready to book? Message us.',
    ]);
  });

  for (const viewport of [PHONE, DESKTOP]) {
    test(`AC23 at ${viewport.width} px, Tab reaches every link and button, each with a focus ring`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      for (const slug of FULL_AND_SPARSE) {
        await open(page, pathOf(slug));
        const { withoutRing, unreached } = await keyboardPass(page);
        expect.soft(unreached, `${slug}: not reached by Tab`).toEqual([]);
        expect.soft(withoutRing, `${slug}: no focus ring`).toEqual([]);
      }
    });
  }

  test('AC23 at 390 px, every touch target is at least 44 px, in the six languages', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    for (const locale of LOCALES) {
      for (const slug of FULL_AND_SPARSE) {
        const path = pathOf(slug, locale);
        await open(page, path);
        expect.soft(await smallTargets(page), path).toEqual([]);
      }
    }
  });

  for (const { name, width, doubled } of [
    { name: 'at 320 px', width: 320, doubled: false },
    { name: 'at 390 px with text at 200%', width: 390, doubled: true },
    { name: 'at 1440 px with text at 200%', width: 1440, doubled: true },
  ]) {
    test(`AC23 ${name}, the page does not scroll sideways and cuts no text, in the six languages`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      for (const locale of LOCALES) {
        for (const slug of CHECKED_SLUGS) {
          const path = pathOf(slug, locale);
          await open(page, path);
          if (doubled) await doubleText(page);

          expect.soft(await sidewaysScroll(page), path).toBe(0);
          expect.soft(await cutTexts(page), path).toEqual([]);
          // Only the row of the other routes scrolls, inside its own frame. The contact bar, outside <main>, scrolls by
          // the design of PCAR-52 when its channels are wider than the screen.
          expect
            .soft(await sidewaysScrollers(page), path)
            .toEqual(slug === ROUTE_SLUGS.full && width < 900 ? ['more'] : []);
        }
      }
    });
  }

  for (const viewport of [PHONE, DESKTOP]) {
    test(`AC24 at ${viewport.width} px, the pages that share components with the route page keep their own look`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      for (const { path, own } of [
        { path: '/en/routes', own: ['.ld-route-card', '.ld-route-card__badge', '.ld-cta'] },
        { path: '/en/day-trips', own: ['.ld-route-card', '.ld-cta'] },
        {
          path: TOUR_PATH,
          own: [
            '.ld-sheet',
            '.ld-price-chip',
            '.ld-price-card',
            '.ld-checklist',
            '.ld-timeline',
            '.ld-route-card',
          ],
        },
        { path: '/en/hourly-car-hire', own: ['.ld-package', '.ld-checklist', '.ld-cta'] },
      ]) {
        await open(page, path);
        const main = page.getByRole('main');
        for (const selector of own) {
          await expect(main.locator(selector).first(), `${path} ${selector}`).toBeVisible();
        }
        // What only the route page has: its cards, its steps, the frame of its lists, its list of sections.
        await expect(
          main.locator('.ld-card, .ld-fare, .ld-step, .ld-checklist--ruled, nav'),
          path,
        ).toHaveCount(0);
        await expect(main.locator('section[id="prices"], section[id="stops"]'), path).toHaveCount(
          0,
        );
        const prices = await pricesOf(page);
        expect(prices.length, path).toBeGreaterThan(0);
        for (const price of prices) {
          expect(price, path).toMatchObject({ numberWhole: true, outOf: [], over: '' });
        }
        expect(await sidewaysScroll(page), path).toBe(0);
      }
    });
  }

  test('AC24 on /fr/routes, the label of an airport pickup is "Accueil à l’aéroport"', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, '/fr/routes');

    const labels = await page.locator('.ld-route-card__badge').allTextContents();
    expect(labels.length).toBeGreaterThan(0);
    expect(new Set(labels)).toEqual(new Set(['Accueil à l’aéroport']));
    expect(await sidewaysScroll(page)).toBe(0);
    expect(await cutTexts(page)).toEqual([]);
  });

  for (const [viewport, coverHeight] of [
    [PHONE, 340],
    [DESKTOP, 560],
  ] as const) {
    test(`AC25 at ${viewport.width} px, the cover is the LCP, in a box of ${coverHeight} px from the start, and nothing moves down the page`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      // The photos arrive late, so a box that waits for its photo would move what is under it.
      await page.route('**/_next/image?*', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 400));
        await route.fallback();
      });
      await page.addInitScript(() => {
        const seen = { shift: 0, lcp: '' };
        Object.assign(window, { seen });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[])
            seen.shift += entry.value;
        }).observe({ type: 'layout-shift', buffered: true });
        new PerformanceObserver((list) => {
          const last = list.getEntries().at(-1) as PerformanceEntry & { element?: Element };
          seen.lcp = last.element?.getAttribute('fetchpriority') ?? '';
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      });
      const seen = () =>
        page.evaluate(() => (window as unknown as { seen: { shift: number; lcp: string } }).seen);

      await page.goto(`${WEB_URL}${pathOf(ROUTE_SLUGS.full)}`, { waitUntil: 'domcontentloaded' });
      const cover = page.getByAltText('Private car route from Da Nang Airport to Hoi An');
      expect((await cover.boundingBox())?.height).toBe(coverHeight);
      await expect.poll(async () => (await seen()).lcp).toBe('high');

      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let top = 0; top < height; top += viewport.height / 2) {
        await page.evaluate((y) => window.scrollTo(0, y), top);
        await page.waitForTimeout(100);
      }
      await page.waitForLoadState('networkidle');
      expect((await seen()).shift).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);

      const { html } = await htmlOf(page.request, `${WEB_URL}${pathOf(ROUTE_SLUGS.full)}`);
      const images = tagsOf(html, 'img');
      expect(images.filter((image) => image.fetchpriority === 'high')).toHaveLength(1);
      expect(images.filter((image) => image.loading !== 'lazy')).toHaveLength(1);
    });
  }

  test('AC25 the CSS in the HTML of the route, tour and hourly pages is 14 KB at most once compressed', async ({
    request,
  }) => {
    for (const path of [pathOf(ROUTE_SLUGS.full), TOUR_PATH, '/en/hourly-car-hire']) {
      const { html } = await htmlOf(request, `${WEB_URL}${path}`);
      const css = [...html.matchAll(/<style[^>]*>([^]*?)<\/style>/g)].map(([, text]) => text);
      expect(css.length, path).toBeGreaterThan(0);
      expect(html, path).not.toMatch(/<link [^>]*rel="stylesheet"/);
      expect(gzipSync(css.join('')).length, path).toBeLessThanOrEqual(14 * 1024);
    }
  });
});
