import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { type APIRequestContext, expect, type Locator, type Page } from '@playwright/test';

import { scanWcag } from './support/axe';
import {
  channelButtonsOf,
  clickChat,
  leadsOf,
  messageOf,
  openHydrated,
  stubChats,
} from './support/chats';
import { type ContactSettings } from './support/contact';
import { collectErrors } from './support/engines';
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
  tagsOf,
  titlesOf,
} from './support/html';
import {
  cutTexts,
  keyboardPass,
  readMessages,
  sidewaysScrollers,
  smallTargets,
} from './support/page-checks';
import {
  buildWeb,
  noDrivers,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-154 (Story PCAR-180): the page of the drivers /{locale}/drivers (USR-FLT02), the band "Meet the drivers" of
// the page of the cars (USR-FLT01.9), and the photos of the drivers at /driver-photos/. The part of each criterion this
// Story builds:
// - AC5: the band, with the photos of three drivers at most; none with no driver.
// - AC6: the round photos and the profiles, in the order of the admin, which change sides from 900 px.
// - AC7: the years of driving, the home and the labels in the language of the page, and the English text marked.
// - AC8: with no driver, 200 and noindex, out of the sitemap and of hreflang.
// - AC11: the title, meta description, canonical, hreflang, Open Graph, JSON-LD and sitemap of the SEO section.
// - AC17: a driver turned off is gone from both pages, and the old links of the photo answer 404.
// - AC18: axe in the light, the dark and the Christmas theme; at 390 px in the six languages.
// - AC21: the three drivers of the seed of Development.
// - NFR2: no script of its own. NFR3: one photo first, the others lazy. NFR5: the last good data, or 500. NFR9: how long
//   a browser keeps a photo. NFR15: no JavaScript, and 320 px.
//
// Tagged @local: they read the seed of the api, or an api with chosen data. support/chats.ts answers the chat apps here.
// Every driver is made up (NFR14).

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
type Locale = (typeof LOCALES)[number];
/** The language tag of a locale, in `<html lang>` and in hreflang. */
const tagOf = (locale: Locale) => (locale === 'zh' ? 'zh-Hans' : locale);

const PHONE = { width: 390, height: 844 };
const NARROWEST = { width: 320, height: 640 };
const DESKTOP = { width: 1440, height: 900 };
/** The narrowest screen with the photo beside the text. */
const SIDE_BY_SIDE = { width: 900, height: 800 };

/** The strings of USR-FLT02 in the SEO section of the SPEC, word for word. */
const SEO = {
  en: {
    title: 'Meet your private driver in Da Nang, Hue',
    description:
      'Meet your private driver before your trip in Da Nang, Hoi An and Hue: see photos, languages spoken and years behind the wheel. Message us to ask for one.',
    h1: 'Meet your private driver',
    lead: 'Our private drivers all live in Central Vietnam. See who speaks your language and tell us when you book; we send them if they are free on your date.',
    leadEmpty: 'Driver profiles are coming soon. Tell us which language you need when you book.',
    cta: 'Want a driver who speaks your language?',
    home: 'Home',
    name: 'Our drivers',
  },
  vi: {
    title: 'Làm quen tài xế xe riêng ở Đà Nẵng, Huế',
    description:
      'Làm quen tài xế xe riêng ở Đà Nẵng, Hội An, Huế: xem ảnh, ngôn ngữ nói được, số năm lái xe và nơi sống. Nhắn cho chúng tôi để hỏi người bạn muốn đi cùng.',
    h1: 'Làm quen tài xế xe riêng của bạn',
    lead: 'Tài xế xe riêng của chúng tôi đều sống ở miền Trung. Xem ai nói được tiếng của bạn và báo khi đặt xe; người đó rảnh ngày bạn đi thì chúng tôi cử tới.',
    leadEmpty: 'Hồ sơ tài xế sẽ sớm có. Khi đặt xe, hãy cho biết bạn cần tài xế nói tiếng gì.',
    cta: 'Muốn tài xế nói được tiếng của bạn?',
    home: 'Trang chủ',
    name: 'Tài xế',
  },
} as const;

/** The three drivers of the seed of Development (R__seed_dev_drivers.sql), in English. */
const SEED_DRIVERS = [
  {
    id: '01970000-0000-7000-8000-000000001301',
    name: 'Demo An',
    since: 2012,
    home: 'Hue',
    chips: ['English', 'Tiếng Việt'],
    highlight: 'I grew up on the road to the Hai Van Pass. Ask me where to stop for the best view.',
    introduction: 'I live in Hue and know this coast in every season.',
  },
  {
    id: '01970000-0000-7000-8000-000000001302',
    name: 'Demo Bình',
    since: 2016,
    home: 'Da Nang',
    chips: ['English', 'Tiếng Việt', '한국어'],
    highlight: 'Traveling with children? Tell me, and we stop as often as you like.',
    introduction: 'I live in Da Nang, close to the airport, and I meet many families there.',
  },
  {
    id: '01970000-0000-7000-8000-000000001303',
    name: 'Demo Chi',
    since: 2019,
    home: 'Hoi An',
    chips: ['English', 'Français'],
    highlight: 'I know the lanes of Hoi An where the lanterns are made.',
    introduction: 'I live in Hoi An and drive to My Son most weeks.',
  },
] as const;
const [AN, BINH, CHI] = SEED_DRIVERS;

/** The year it is in Vietnam. */
const vietnamYear = () =>
  Number(
    new Intl.DateTimeFormat('en', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(
      new Date(),
    ),
  );

interface Settings extends ContactSettings {
  holidayTheme: string;
}

interface DriverBody {
  id: string;
  firstName: string;
  photo: { key: string; width: number; height: number };
  languages: string[];
  drivingSince: number;
  homePlace: string;
  highlight: { text: string; locale: string };
  introduction: { text: string; locale: string };
}
interface DriversBody {
  locale: string;
  drivers: DriverBody[];
}

const main = (page: Page): Locator => page.getByRole('main');
/** The profile of a driver: the section their round photo leads to. */
const profile = (page: Page, { id }: { id: string }): Locator =>
  page.locator(`section[id="driver-${id}"]`);
const strip = (page: Page): Locator => page.getByRole('navigation', { name: 'Drivers' });
const band = (page: Page): Locator =>
  main(page).getByRole('region', { name: 'Meet the drivers', exact: true });
const photoPath = (key: string, size: 'small' | 'large') => `/driver-photos/${key}-${size}.jpg`;

/** Three workers may share the dev server, which compiles a page on the first request. */
const SLOW_START = 90_000;

const scrollsSideways = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );

/** Whether each of these photos has loaded: the browser has its pixels. */
async function expectPhotosLoaded(photos: Locator, count: number): Promise<void> {
  await expect(photos).toHaveCount(count);
  for (const photo of await photos.all()) {
    await photo.scrollIntoViewIfNeeded();
    await expect
      .poll(
        () => photo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth),
        { timeout: 30_000 },
      )
      .toBeGreaterThan(0);
  }
}

async function seedDriversOf(locale: string): Promise<DriversBody> {
  const response = await fetch(`${API_URL}/api/v1/drivers?locale=${locale}`);
  expect(response.status).toBe(200);
  return (await response.json()) as DriversBody;
}

/**
 * Waits until the pages have the drivers and the channels of the seed: the web may ask before the api is up, and then
 * keeps an empty answer for 60 seconds at most (NFR5).
 */
async function waitForSeed({ request }: { request: APIRequestContext }): Promise<void> {
  for (const path of ['/en/drivers', '/en/cars']) {
    await expect
      .poll(
        async () => {
          const { html } = await htmlOf(request, path);
          return html.includes('/driver-photos/') && html.includes('https://wa.me/');
        },
        { timeout: 90_000, intervals: [1_000, 5_000] },
      )
      .toBe(true);
  }
}

test.describe('the drivers on the seed @local', () => {
  test.beforeEach(waitForSeed);
  test.describe.configure({ timeout: 180_000 });

  test('AC6 AC21 the breadcrumb, the H1, the lead, three round photos, then the three profiles, in the order of the admin, and the call to action', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openHydrated(page, '/en/drivers', SLOW_START);

    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(SEO.en.name);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SEO.en.h1);
    await expect(main(page).getByText(SEO.en.lead)).toBeVisible();
    await expect(strip(page).getByRole('link')).toHaveText(SEED_DRIVERS.map(({ name }) => name));
    expect(
      await main(page)
        .locator('section[id^="driver-"]')
        .evaluateAll((all) => all.map(({ id }) => id)),
    ).toEqual(SEED_DRIVERS.map(({ id }) => `driver-${id}`));

    for (const driver of SEED_DRIVERS) {
      const shown = profile(page, driver);
      await expect(shown.getByRole('heading', { level: 2 })).toHaveText(driver.name);
      await expect(shown.getByRole('img', { name: driver.name, exact: true })).toBeVisible();
      await expect(shown.getByRole('list', { name: 'Speaks' }).getByRole('listitem')).toHaveText([
        ...driver.chips,
      ]);
      await expect(
        shown.getByText(`${vietnamYear() - driver.since} years driving`, { exact: true }),
      ).toBeVisible();
      await expect(shown.getByText(`Lives in ${driver.home}`, { exact: true })).toBeVisible();
      await expect(shown.locator('blockquote')).toHaveText(driver.highlight);
      await expect(shown.getByText(driver.introduction)).toBeVisible();
    }
    await expect(main(page).getByRole('heading', { level: 2 })).toHaveText([
      ...SEED_DRIVERS.map(({ name }) => name),
      SEO.en.cta,
    ]);
    await expectPhotosLoaded(main(page).locator('img[src^="/driver-photos/"]'), 6);
    expect(errors).toEqual([]);
  });

  test('AC6 a round photo leads to the profile of its driver, clear of the header', async ({
    page,
  }) => {
    for (const viewport of [PHONE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await openHydrated(page, '/en/drivers', SLOW_START);
      await strip(page).getByRole('link', { name: BINH.name }).click();

      await expect(page).toHaveURL(new RegExp(`/en/drivers#driver-${BINH.id}$`));
      const photo = profile(page, BINH).getByRole('img', { name: BINH.name });
      await expect(photo).toBeInViewport();
      const bar = await page.getByRole('banner').boundingBox();
      await expect
        .poll(async () => Math.round((await photo.boundingBox())?.y ?? -1))
        .toBeGreaterThanOrEqual(Math.round((bar?.y ?? 0) + (bar?.height ?? 0)));
    }
  });

  test('AC6 from 900 px the photo is 4:5 and changes sides from one profile to the next; under it, it is square and above the text', async ({
    page,
  }) => {
    const placesOf = async (driver: { id: string; name: string }) => {
      const photo = await profile(page, driver)
        .getByRole('img', { name: driver.name })
        .boundingBox();
      const name = await profile(page, driver).getByRole('heading', { level: 2 }).boundingBox();
      if (!photo || !name) throw new Error(`${driver.name} has no photo or no name`);
      return { photo, name };
    };
    for (const viewport of [SIDE_BY_SIDE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await page.goto('/en/drivers');

      for (const [index, driver] of SEED_DRIVERS.entries()) {
        const { photo, name } = await placesOf(driver);
        expect(photo.width / photo.height).toBeCloseTo(4 / 5, 2);
        if (index % 2 === 0) expect(photo.x + photo.width).toBeLessThan(name.x);
        else expect(name.x + name.width).toBeLessThan(photo.x);
      }
    }
    await page.setViewportSize({ width: SIDE_BY_SIDE.width - 1, height: 800 });
    for (const driver of SEED_DRIVERS) {
      const { photo, name } = await placesOf(driver);
      expect(photo.width / photo.height).toBeCloseTo(1, 2);
      expect(photo.y + photo.height).toBeLessThanOrEqual(name.y);
    }
  });

  test('AC6 the call to action has every channel of the admin, a message that names no driver, and drivers_cta', async ({
    page,
  }) => {
    await stubChats(page.context());
    await openHydrated(page, '/en/drivers', SLOW_START);
    const cta = main(page).getByRole('region', { name: SEO.en.cta, exact: true });

    await expect(channelButtonsOf(cta)).toHaveCount(7);
    const whatsApp = cta.getByRole('link', { name: 'WhatsApp' });
    expect(messageOf((await whatsApp.getAttribute('href')) ?? undefined)).toBe(
      "Hello Lantern Drivers, I'd like to book a private car.",
    );
    await clickChat(page, whatsApp);

    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'whatsapp', lead_location: 'drivers_cta' }]);
  });

  test('AC7 on the Korean page, the labels are Korean, and an introduction the admin has only in English is marked so', async ({
    page,
  }) => {
    await page.goto('/ko/drivers');

    const chi = profile(page, CHI);
    await expect(chi.getByText(`운전 경력 ${vietnamYear() - CHI.since}년`)).toBeVisible();
    await expect(chi.getByText('호이안 거주')).toBeVisible();
    await expect(chi.locator('blockquote')).not.toHaveAttribute('lang');
    await expect(chi.getByText(CHI.introduction)).toHaveAttribute('lang', 'en');
  });

  test('AC5 the page of the cars has the band with the three round photos before the call to action, and its link opens the page of the drivers', async ({
    page,
  }) => {
    for (const viewport of [PHONE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await openHydrated(page, '/en/cars', SLOW_START);
      await expect(
        band(page).getByText('Local drivers who know the roads, and the languages they speak.'),
      ).toBeVisible();
      await expectPhotosLoaded(band(page).locator('img'), 3);
      await expect(main(page).getByRole('heading', { level: 2 })).toHaveText([
        '4-seat car',
        '7-seat car',
        'Meet the drivers',
        'Not sure which car?',
      ]);
    }

    await band(page).getByRole('link', { name: 'See the drivers' }).click();

    await expect(page).toHaveURL(/\/en\/drivers$/, { timeout: SLOW_START });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SEO.en.h1);
  });

  test('NFR3 only the photo of the first profile loads first; every other one is lazy, and a round photo is the small one', async ({
    request,
  }) => {
    const photosOf = async (path: string) =>
      tagsOf((await htmlOf(request, path)).html, 'img').filter(({ src }) =>
        src?.startsWith('/driver-photos/'),
      );
    const onDrivers = await photosOf('/en/drivers');
    const small = onDrivers.filter(({ src }) => src?.endsWith('-small.jpg'));
    const large = onDrivers.filter(({ src }) => src?.endsWith('-large.jpg'));

    expect(onDrivers).toHaveLength(6);
    expect(large.map((photo) => photo.fetchpriority)).toEqual(['high', undefined, undefined]);
    expect(large.slice(1).every(({ loading }) => loading === 'lazy')).toBe(true);
    expect(small.map(({ width, height, loading }) => ({ width, height, loading }))).toEqual(
      SEED_DRIVERS.map(() => ({ width: '216', height: '216', loading: 'lazy' })),
    );
    const onCars = await photosOf('/en/cars');
    expect(onCars.map(({ src, loading }) => [src?.endsWith('-small.jpg'), loading])).toEqual(
      SEED_DRIVERS.map(() => [true, 'lazy']),
    );
    for (const [photos, most] of [
      [small, 15],
      [large, 120],
    ] as const) {
      for (const { src } of photos) {
        const bytes = await (await request.get(src ?? '')).body();
        expect(bytes.length, src).toBeLessThanOrEqual(most * 1024);
      }
    }
  });

  test('NFR9 a photo of a driver stays in the browser for an hour, in no index, and never goes through /_next/image', async ({
    request,
  }) => {
    const { drivers } = await seedDriversOf('en');
    const key = drivers[0]?.photo.key ?? '';
    for (const size of ['small', 'large'] as const) {
      const response = await request.get(photoPath(key, size), { maxRedirects: 0 });
      const headers = response.headers();

      expect(response.status()).toBe(200);
      expect(headers['content-type']).toBe('image/jpeg');
      expect(headers['cache-control']).toBe('private, max-age=3600');
      expect(headers['x-robots-tag']).toBe('noindex');
      expect(headers['x-content-type-options']).toBe('nosniff');
      const optimized = await request.get(
        `/_next/image?url=${encodeURIComponent(photoPath(key, size))}&w=640&q=75`,
        { maxRedirects: 0 },
      );
      expect(optimized.status()).toBe(400);
    }
    for (const file of [`${'0'.repeat(32)}-small.jpg`, `${key}-medium.jpg`, `${key}.jpg`]) {
      const missing = await request.get(`/driver-photos/${file}`, { maxRedirects: 0 });
      expect(missing.status(), file).toBe(404);
      expect(missing.headers()['cache-control'], file).toBe('no-store');
    }
  });
});

test.describe('the page of the drivers with no JavaScript @local', () => {
  test.beforeEach(waitForSeed);
  test.use({ javaScriptEnabled: false });
  test.describe.configure({ timeout: 180_000 });

  test('AC11 NFR15 with no JavaScript, the page has every text and link, and a round photo reaches its profile', async ({
    page,
  }) => {
    await page.goto('/en/drivers');

    for (const driver of SEED_DRIVERS) {
      const shown = profile(page, driver);
      await expect(shown.getByRole('heading', { level: 2 })).toHaveText(driver.name);
      await expect(shown.locator('blockquote')).toHaveText(driver.highlight);
      await expect(shown.getByText(driver.introduction)).toBeVisible();
    }
    await expect(main(page).getByRole('button')).toHaveCount(0);

    await strip(page).getByRole('link', { name: CHI.name }).click();
    await expect(page).toHaveURL(new RegExp(`#driver-${CHI.id}$`));
    await expect(profile(page, CHI).getByRole('img', { name: CHI.name })).toBeInViewport();

    await page.goto('/en/cars');
    await expect(band(page).getByRole('link', { name: 'See the drivers' })).toHaveAttribute(
      'href',
      '/en/drivers',
    );
  });
});

test.describe('the SEO of the page of the drivers @local', () => {
  test.beforeEach(waitForSeed);
  test.describe.configure({ timeout: 180_000 });

  for (const locale of ['en', 'vi'] as const) {
    test(`AC11 /${locale}/drivers has the title, meta description, headings and lead of the SPEC, and shares the image of the language`, async ({
      request,
      baseURL,
    }) => {
      const { status, html } = await htmlOf(request, `/${locale}/drivers`);
      const head = headOf(html);
      const { title, description, h1, lead, cta } = SEO[locale];

      expect(status).toBe(200);
      expect(titlesOf(head)).toEqual([`${title} · Lantern Drivers`]);
      expect(metaContents(head, 'description')).toEqual([description]);
      expect(metaContents(head, 'og:title')).toEqual([title]);
      expect(metaContents(head, 'og:description')).toEqual([description]);
      expect(metaContents(head, 'robots').join()).not.toContain('noindex');
      expect(metaContents(head, 'og:image')).toEqual([
        expect.stringMatching(new RegExp(`^${originOf(baseURL)}/${locale}/opengraph-image`)),
      ]);

      const headings = headingsOf(html.slice(html.indexOf('<main'), html.indexOf('</main>')));
      expect(headings).toEqual([
        { level: 1, text: h1 },
        ...SEED_DRIVERS.map(({ name }) => ({ level: 2, text: name })),
        { level: 2, text: cta },
      ]);
      expect(html).toContain(lead);
    });

    test(`AC11 NFR9 /${locale}/drivers has one JSON-LD: a WebPage with its breadcrumb, and neither a Person, nor a name or a photo of a driver in it or in the head`, async ({
      request,
      baseURL,
    }) => {
      const origin = originOf(baseURL);
      const url = `${origin}/${locale}/drivers`;
      const { html } = await htmlOf(request, `/${locale}/drivers`);
      const graph = graphOf(html);
      const { title, description, home, name } = SEO[locale];

      expect(graph.map((node) => node['@type'])).toEqual([
        'Organization',
        'WebSite',
        'WebPage',
        'BreadcrumbList',
      ]);
      expect(nodeOf(graph, 'WebPage')).toMatchObject({
        url,
        name: title,
        description,
        inLanguage: locale,
        breadcrumb: { '@id': `${url}#breadcrumb` },
      });
      expect(nodeOf(graph, 'BreadcrumbList')).toMatchObject({
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { position: 1, name: home, item: `${origin}/${locale}` },
          { position: 2, name, item: url },
        ],
      });
      const metas = JSON.stringify([graph, tagsOf(headOf(html), 'meta'), titlesOf(headOf(html))]);
      expect(metas).not.toContain('/driver-photos/');
      for (const driver of SEED_DRIVERS) expect(metas).not.toContain(driver.name);
    });
  }

  test('AC11 each language has its own title and description, its lang, its canonical, its hreflang and its place in the sitemap', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const versions = {
      ...Object.fromEntries(
        LOCALES.map((locale) => [tagOf(locale), `${origin}/${locale}/drivers`]),
      ),
      'x-default': `${origin}/en/drivers`,
    };
    const webDir = dirname(test.info().project.testDir);
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const locale of LOCALES) {
      const url = `${origin}/${locale}/drivers`;
      const { status, html } = await htmlOf(request, `/${locale}/drivers`);
      const head = headOf(html);
      const words = readMessages(webDir, locale).Drivers as Record<string, string>;

      expect(status, url).toBe(200);
      expect(html, url).toMatch(new RegExp(`<html[^>]* lang="${tagOf(locale)}"`));
      expect(titlesOf(head), url).toEqual([`${words.metaTitle} · Lantern Drivers`]);
      expect(metaContents(head, 'description'), url).toEqual([words.metaDescription]);
      expect(linksOf(head), url).toEqual({ canonical: [url], hreflang: versions });
      expect(metaContents(head, 'og:url'), url).toEqual([url]);
      titles.add(words.metaTitle ?? '');
      descriptions.add(words.metaDescription ?? '');
    }
    expect([titles.size, descriptions.size]).toEqual([LOCALES.length, LOCALES.length]);

    const { html: xml } = await htmlOf(request, '/sitemap.xml');
    const entries = sitemapUrlsOf(xml).filter(({ loc }) => loc.endsWith('/drivers'));
    expect(entries).toEqual(
      LOCALES.map((locale) => ({ loc: `${origin}/${locale}/drivers`, links: versions })),
    );
  });
});

// A web of its own on a stub api, a production build, with the drivers and the settings each test chooses: the steps
// below run in order on the same server. The stub passes every other request, and what no test has chosen yet, on to the
// api this machine starts.
const PORTS = STUB_SITE_PORTS.drivers;
const WEB_URL = `http://localhost:${PORTS.web}`;

test.describe('the drivers on chosen data @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 600_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;
  let seedSettings: Settings | undefined;
  /** The drivers of the seed, by language. */
  const seedDrivers = new Map<string, DriversBody>();

  /** The drivers of the seed in a language, each changed by `change`, which drops one with `null`. */
  const driversOf =
    (change: (driver: DriverBody) => DriverBody | null = (driver) => driver) =>
    (locale: string): DriversBody => ({
      locale,
      drivers: (seedDrivers.get(locale)?.drivers ?? []).flatMap((driver) => change(driver) ?? []),
    });

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const settings = await fetch(`${API_URL}/api/v1/site-settings`);
    expect(settings.status).toBe(200);
    seedSettings = (await settings.json()) as Settings;
    for (const locale of LOCALES) seedDrivers.set(locale, await seedDriversOf(locale));
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api, API_URL);
    api.setMode({ kind: 'answer', body: seedSettings });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS, { SITE_INDEXING: 'true' });
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** Calls the webhook of the web as the api does after a save. */
  async function refresh(request: APIRequestContext, tags: readonly string[]): Promise<void> {
    const webhook = await request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags },
    });
    expect(webhook.status()).toBe(200);
  }

  /** Waits until a page says what the api now does, within the 30 seconds of NFR4. */
  async function waitForPage(
    request: APIRequestContext,
    mark: (html: string) => boolean,
    path = '/en/drivers',
  ): Promise<void> {
    await expect
      .poll(async () => mark((await htmlOf(request, `${WEB_URL}${path}`)).html), {
        timeout: 30_000,
        intervals: [500],
      })
      .toBe(true);
  }

  test('NFR5 while the web has never read the drivers, the page answers 500 with noindex, not the page with no driver, the sitemap 500, and the page of the cars 200 with no band', async ({
    request,
  }) => {
    api?.setDriversMode({ kind: 'fail' });

    const { status, html } = await htmlOf(request, `${WEB_URL}/en/drivers`);

    expect(status).toBe(500);
    expect(html).toContain('noindex');
    expect(html).not.toContain(SEO.en.leadEmpty);
    expect((await htmlOf(request, `${WEB_URL}/sitemap.xml`)).status).toBe(500);
    const cars = await htmlOf(request, `${WEB_URL}/en/cars`);
    expect(cars.status).toBe(200);
    expect(headingsOf(cars.html).map(({ text }) => text)).toContain('4-seat car');
    expect(headingsOf(cars.html).map(({ text }) => text)).not.toContain('Meet the drivers');
  });

  for (const locale of ['en', 'vi'] as const) {
    test(`AC8 with no driver, /${locale}/drivers answers 200 with its H1, its lead and the call to action, noindex, and no canonical or hreflang`, async ({
      page,
      request,
    }) => {
      const { h1, leadEmpty, cta } = SEO[locale];
      api?.setDriversMode({ kind: 'answer', bodyOf: noDrivers });
      await refresh(request, ['fleet']);
      await waitForPage(request, (html) => html.includes(leadEmpty), `/${locale}/drivers`);

      const { status, html } = await htmlOf(request, `${WEB_URL}/${locale}/drivers`);
      const head = headOf(html);

      expect(status).toBe(200);
      expect(metaContents(head, 'robots')).toEqual(['noindex, follow']);
      expect(linksOf(head)).toEqual({ canonical: [], hreflang: {} });
      expect(graphOf(html).map((node) => node['@type'])).toEqual(['Organization', 'WebSite']);
      await page.goto(`${WEB_URL}/${locale}/drivers`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
      await expect(main(page).getByText(leadEmpty)).toBeVisible();
      await expect(main(page).getByRole('heading', { level: 2 })).toHaveText([cta]);
      await expect(main(page).locator('img')).toHaveCount(0);
      await expect(main(page).getByRole('navigation')).toHaveCount(1);
    });
  }

  test('AC5 AC8 with no driver, the sitemap has no page of the drivers, and the page of the cars no band', async ({
    page,
    request,
  }) => {
    const { status, html: xml } = await htmlOf(request, `${WEB_URL}/sitemap.xml`);
    expect(status).toBe(200);
    expect(sitemapUrlsOf(xml).filter(({ loc }) => loc.endsWith('/drivers'))).toEqual([]);

    await page.goto(`${WEB_URL}/en/cars`);
    await expect(main(page).getByRole('heading', { level: 2 })).toHaveText([
      '4-seat car',
      '7-seat car',
      'Not sure which car?',
    ]);
  });

  test('AC5 AC8 the first driver brings back the index, the sitemap and the band, within 30 seconds', async ({
    request,
  }) => {
    api?.setDriversMode({ kind: 'answer', bodyOf: driversOf() });
    await refresh(request, ['fleet']);
    await waitForPage(request, (html) => html.includes(AN.name));
    await waitForPage(request, (html) => html.includes('/driver-photos/'), '/en/cars');

    const head = headOf((await htmlOf(request, `${WEB_URL}/en/drivers`)).html);
    expect(metaContents(head, 'robots').join()).not.toContain('noindex');
    expect(linksOf(head).canonical).toEqual([`${WEB_URL}/en/drivers`]);
    const { html: xml } = await htmlOf(request, `${WEB_URL}/sitemap.xml`);
    expect(sitemapUrlsOf(xml).filter(({ loc }) => loc.endsWith('/drivers'))).toHaveLength(6);
  });

  test('AC7 on the French page, a driver of Hue since 2012 with English texts only has French labels, and the two texts in English with lang="en"', async ({
    page,
    request,
  }) => {
    const english = seedDrivers.get('en')?.drivers[0];
    api?.setDriversMode({
      kind: 'answer',
      bodyOf: driversOf((driver) =>
        driver.id === AN.id && english
          ? { ...driver, highlight: english.highlight, introduction: english.introduction }
          : driver,
      ),
    });
    await refresh(request, ['fleet']);
    await waitForPage(request, (html) => html.includes(AN.highlight), '/fr/drivers');
    await page.goto(`${WEB_URL}/fr/drivers`);

    const an = profile(page, AN);
    await expect(an.getByText(`${vietnamYear() - 2012} ans de conduite`)).toBeVisible();
    await expect(an.getByText('Habite à Hué', { exact: true })).toBeVisible();
    const chips = an.getByRole('list', { name: 'Langues parlées' }).getByRole('listitem');
    await expect(chips).toHaveText(['English', 'Tiếng Việt']);
    expect(await chips.evaluateAll((all) => all.map((chip) => chip.getAttribute('lang')))).toEqual([
      'en',
      'vi',
    ]);
    await expect(an.locator('blockquote')).toHaveText(AN.highlight);
    await expect(an.locator('blockquote')).toHaveAttribute('lang', 'en');
    await expect(an.getByText(AN.introduction)).toHaveAttribute('lang', 'en');
  });

  test('NFR5 when the api then fails, the page keeps the last drivers it read', async ({
    request,
  }) => {
    api?.setDriversMode({ kind: 'answer', bodyOf: driversOf() });
    await refresh(request, ['fleet']);
    for (const locale of LOCALES) {
      await waitForPage(request, (html) => html.includes(CHI.name), `/${locale}/drivers`);
    }
    api?.setDriversMode({ kind: 'fail' });
    await refresh(request, ['fleet']);

    const { status, html } = await htmlOf(request, `${WEB_URL}/en/drivers`);

    expect(status).toBe(200);
    for (const { name } of SEED_DRIVERS) expect(html).toContain(name);
  });

  test('AC17 a driver turned off is in neither page within 30 seconds, in no language, and the old links of the photo answer 404 in both sizes', async ({
    request,
  }) => {
    const key = seedDrivers.get('en')?.drivers[0]?.photo.key ?? '';
    const introductions = LOCALES.map(
      (locale) => seedDrivers.get(locale)?.drivers[0]?.introduction.text.split('\n')[0] ?? '',
    );
    api?.setDriversMode({ kind: 'answer', bodyOf: driversOf() });
    await refresh(request, ['fleet']);
    await waitForPage(request, (html) => html.includes(key));
    await waitForPage(request, (html) => html.includes(key), '/en/cars');
    for (const size of ['small', 'large'] as const) {
      expect((await request.get(`${WEB_URL}${photoPath(key, size)}`)).status()).toBe(200);
    }

    api?.setDriversMode({
      kind: 'answer',
      bodyOf: driversOf((driver) => (driver.id === AN.id ? null : driver)),
    });
    // The photo is gone at once: the web asks the api on every read, and keeps no copy (NFR9).
    for (const size of ['small', 'large'] as const) {
      const photo = await request.get(`${WEB_URL}${photoPath(key, size)}`);
      expect(photo.status()).toBe(404);
      expect(photo.headers()['cache-control']).toBe('no-store');
    }
    await refresh(request, ['fleet']);

    for (const path of ['/drivers', '/cars']) {
      for (const [index, locale] of LOCALES.entries()) {
        const url = `/${locale}${path}`;
        await waitForPage(request, (html) => !html.includes(AN.name), url);
        const { status, html } = await htmlOf(request, `${WEB_URL}${url}`);
        expect(status, url).toBe(200);
        expect(html, url).toContain('/driver-photos/');
        expect(html, url).not.toContain(key);
        expect(html, url).not.toContain(AN.id);
        expect(html, url).not.toContain(introductions[index]);
      }
    }
  });

  test('NFR5 AC17 when the api then fails, the driver turned off does not come back in any language', async ({
    request,
  }) => {
    api?.setDriversMode({ kind: 'fail' });
    await refresh(request, ['fleet']);

    for (const locale of LOCALES) {
      const { status, html } = await htmlOf(request, `${WEB_URL}/${locale}/drivers`);
      expect(status, locale).toBe(200);
      expect(html, locale).toContain(BINH.name);
      expect(html, locale).not.toContain(AN.name);
    }
    api?.setDriversMode({ kind: 'answer', bodyOf: driversOf() });
    await refresh(request, ['fleet']);
    await waitForPage(request, (html) => html.includes(AN.name));
  });

  for (const holidayTheme of ['default', 'christmas'] as const) {
    test(`AC18 axe finds no violation on either page, ${holidayTheme} theme, light and dark, on a phone and a desktop`, async ({
      page,
      request,
    }) => {
      api?.setMode({ kind: 'answer', body: { ...seedSettings, holidayTheme } });
      await refresh(request, ['brand', 'holiday-theme']);
      for (const path of ['/en/drivers', '/en/cars']) {
        await waitForPage(
          request,
          (html) =>
            html.includes(`data-holiday="${holidayTheme}"`) && html.includes('/driver-photos/'),
          path,
        );
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme });
          for (const viewport of [PHONE, DESKTOP]) {
            await page.setViewportSize(viewport);
            await openHydrated(page, `${WEB_URL}${path}`);
            await expect(page.locator('html')).toHaveAttribute('data-mode', colorScheme);

            const { violations } = await scanWcag(page);
            expect(violations, `${path}, ${colorScheme} at ${viewport.width} px`).toEqual([]);
          }
        }
      }
    });
  }

  test('AC18 NFR15 at 390 px and 320 px in every language, nothing scrolls sideways or is cut, and every touch target is 44 px at least', async ({
    page,
  }) => {
    for (const viewport of [PHONE, NARROWEST]) {
      await page.setViewportSize(viewport);
      for (const locale of LOCALES) {
        for (const path of ['/drivers', '/cars']) {
          const where = `/${locale}${path} at ${viewport.width} px`;
          await openHydrated(page, `${WEB_URL}/${locale}${path}`);

          expect(await scrollsSideways(page), where).toBe(false);
          expect(await sidewaysScrollers(page), where).toEqual([]);
          expect(await cutTexts(page), where).toEqual([]);
          if (viewport === PHONE) expect(await smallTargets(page), where).toEqual([]);
        }
      }
    }
  });

  test('AC18 the strip of eight drivers, one with a long name, wraps on a phone, and nothing is cut', async ({
    page,
    request,
  }) => {
    const longName = 'Demo Nguyễn-Phước-Bảo-Khánh';
    const many = (locale: string): DriversBody => {
      const { drivers } = driversOf()(locale);
      return {
        locale,
        drivers: Array.from({ length: 8 }, (_, index) => {
          const driver = drivers[index % drivers.length] as DriverBody;
          return {
            ...driver,
            id: `${driver.id.slice(0, -1)}${index}`,
            firstName: index === 7 ? longName : driver.firstName,
          };
        }),
      };
    };
    api?.setDriversMode({ kind: 'answer', bodyOf: many });
    await refresh(request, ['fleet']);
    await waitForPage(request, (html) => html.includes(longName));
    for (const viewport of [NARROWEST, PHONE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await openHydrated(page, `${WEB_URL}/en/drivers`);

      await expect(strip(page).getByRole('link')).toHaveCount(8);
      expect(await scrollsSideways(page)).toBe(false);
      expect(await sidewaysScrollers(page)).toEqual([]);
      expect(await cutTexts(page)).toEqual([]);
    }
    api?.setDriversMode({ kind: 'answer', bodyOf: driversOf() });
    await refresh(request, ['fleet']);
    await waitForPage(request, (html) => !html.includes(longName));
  });

  test('AC18 the keyboard reaches every control of the page, with a ring on each', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openHydrated(page, `${WEB_URL}/en/drivers`);
    // Each of these is a link until its part of the page hydrates: a pass that starts before loses the focus with it.
    await expect(main(page).getByRole('button', { name: 'WeChat' })).toBeVisible();
    await expect(
      page.getByRole('contentinfo').getByRole('button', { name: 'WeChat' }),
    ).toBeVisible();
    await expect(page.locator('button.ld-chatfab')).toBeVisible();

    expect(await keyboardPass(page)).toEqual({ withoutRing: [], unreached: [] });
  });

  test('NFR2 the page of the drivers loads no script the About page does not load', async ({
    request,
  }) => {
    const scriptsOf = async (path: string) =>
      new Set(
        [
          ...(await htmlOf(request, `${WEB_URL}${path}`)).html.matchAll(
            /<script[^>]* src="([^"]+)"/g,
          ),
        ].map(([, src]) => src),
      );
    const about = await scriptsOf('/en/about');
    const drivers = await scriptsOf('/en/drivers');

    expect(drivers.size).toBeGreaterThan(0);
    expect([...drivers].filter((src) => !about.has(src))).toEqual([]);
  });

  test('NFR2 the styles of the drivers are on the two pages of this Epic, and on no other page', async ({
    request,
  }) => {
    const stylesOf = async (path: string) =>
      [
        ...(await htmlOf(request, `${WEB_URL}${path}`)).html.matchAll(
          /<style[^>]*>([^]*?)<\/style>/g,
        ),
      ].join('');

    for (const path of ['/en/drivers', '/en/cars']) {
      expect(await stylesOf(path), path).toContain('.ld-driver');
    }
    for (const path of ['/en', '/en/routes', '/en/day-trips', '/en/contact', '/en/about']) {
      const styles = await stylesOf(path);
      expect(styles.length, path).toBeGreaterThan(0);
      expect(styles, path).not.toMatch(/\.ld-(driver|fleet)/);
    }
  });

  test('AC6 with no channel, there is no call to action, and the profiles stay', async ({
    page,
    request,
  }) => {
    api?.setMode({ kind: 'answer', body: { ...seedSettings, contactChannels: {} } });
    await refresh(request, ['brand']);
    await waitForPage(request, (html) => !html.includes('wa.me'));
    await page.goto(`${WEB_URL}/en/drivers`);

    await expect(main(page).getByRole('heading', { level: 2 })).toHaveText(
      SEED_DRIVERS.map(({ name }) => name),
    );
  });
});
