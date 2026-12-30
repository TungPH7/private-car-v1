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
  titlesOf,
} from './support/html';
import { cutTexts, keyboardPass, readMessages, smallTargets } from './support/page-checks';
import { bothCars, routeListOf, type StubPrices } from './support/route-data';
import {
  bareVehicleTypes,
  buildWeb,
  NO_CAR_DETAILS,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-154 (Story PCAR-179): the page of the cars /{locale}/cars (USR-FLT01). The part of each criterion this Story
// builds:
// - AC1: the breadcrumb, the H1, the lead, the jump buttons and a block per vehicle type, which change sides from 900 px.
// - AC2: the "From" price, the lowest of the visible routes, and the new one after a change of the admin.
// - AC3: what the admin has not filled in is not there.
// - AC4: "Ask for this car" and its message, with one generate_lead of its own.
// - AC5: the call to action. The band "Meet the drivers" (Story PCAR-180) is in drivers.spec.ts.
// - AC11: the title, meta description, canonical, hreflang, Open Graph, JSON-LD and sitemap of the SEO section.
// - AC18: axe in the light, the dark and the Christmas theme; at 390 px in the six languages.
// - AC21: the two vehicle types of the seed of Development.
// - NFR3: the photo of the first car on the first screen of a phone. NFR5: the last good data, or 500. NFR15: no
//   JavaScript, and 320 px.
// AC19, the measured pages of CI, is in lighthouserc.cjs and scripts/perf.
//
// Tagged @local: they read the seed of the api, or an api with chosen data. support/chats.ts answers the chat apps here.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
type Locale = (typeof LOCALES)[number];
/** The language tag of a locale, in `<html lang>` and in hreflang. */
const tagOf = (locale: Locale) => (locale === 'zh' ? 'zh-Hans' : locale);

const PHONE = { width: 390, height: 844 };
/** The phone of the measured pages of CI. */
const LIGHTHOUSE_PHONE = { width: 412, height: 823 };
const NARROWEST = { width: 320, height: 640 };
const DESKTOP = { width: 1440, height: 900 };
/** The narrowest screen with the photo beside the text. */
const SIDE_BY_SIDE = { width: 900, height: 800 };

/** The strings of USR-FLT01 in the SEO section of the SPEC, word for word; the lead is that of PCAR-179. */
const SEO = {
  en: {
    title: '4- and 7-seat cars with driver in Da Nang',
    description:
      'See our 4- and 7-seat cars with driver in Da Nang, Hoi An and Hue: models, passengers, suitcases and amenities. Pick your size, then message us to book.',
    h1: '4-seat and 7-seat cars with driver',
    lead: 'Our 4- and 7-seat cars with driver are private and clean. Pick the size; the price is per car, not per person.',
    h2: ['4-seat car', '7-seat car', 'Meet the drivers', 'Not sure which car?'],
    home: 'Home',
    name: 'Our cars',
    alt: '4-seat car: Toyota Vios, Hyundai Accent or similar',
  },
  vi: {
    title: 'Xe 4 chỗ và 7 chỗ có tài xế ở Đà Nẵng',
    description:
      'Xe 4 chỗ và 7 chỗ có tài xế ở Đà Nẵng, Hội An, Huế: xem mẫu xe, số khách, số vali và tiện nghi. Chọn cỡ xe hợp với đoàn rồi nhắn cho chúng tôi để đặt xe.',
    h1: 'Xe 4 chỗ và 7 chỗ có tài xế',
    lead: 'Xe 4 chỗ và 7 chỗ có tài xế của chúng tôi là xe riêng và sạch sẽ. Chọn cỡ xe; giá tính theo xe, không theo người.',
    h2: ['Xe 4 chỗ', 'Xe 7 chỗ', 'Làm quen với tài xế', 'Chưa biết chọn xe nào?'],
    home: 'Trang chủ',
    name: 'Đội xe',
    alt: 'Xe 4 chỗ: Toyota Vios, Hyundai Accent hoặc tương đương',
  },
} as const;

/** The two vehicle types of the seed of Development (R__seed_dev_vehicle_types.sql), in English. */
const SEED_CARS = [
  {
    code: 'seat-4',
    name: '4-seat car',
    seats: '4 seats',
    model: 'Toyota Vios, Hyundai Accent or similar',
    specs: ['3 passengers', '2 large suitcases', '2 small bags'],
  },
  {
    code: 'seat-7',
    name: '7-seat car',
    seats: '7 seats',
    model: 'Toyota Innova, Mitsubishi Xpander or similar',
    specs: ['6 passengers', '3 large suitcases', '3 small bags'],
  },
] as const;
const AMENITIES = [
  'Air-conditioning',
  'Bottled water',
  'Phone charger',
  'Wi-Fi',
  'Child seat on request',
];
/** The photo of the 4-seat car of the seed. */
const SEED_PHOTO = { file: `5eed${'0'.repeat(26)}21.jpg`, width: 1280, height: 720 };

interface Settings extends ContactSettings {
  holidayTheme: string;
}

const main = (page: Page): Locator => page.getByRole('main');
/** The block of a vehicle type: the section its jump button leads to. */
const block = (page: Page, code: string): Locator => page.locator(`section#${code}`);
const photoOf = (car: Locator): Locator => car.locator('img');
const askOf = (car: Locator): Locator =>
  car.getByRole('button', { name: /^Ask for this car|^Hỏi xe này/ });
const chooser = (page: Page): Locator => page.locator('.ld-chooser');
const inChooser = (page: Page, app: string): Locator =>
  chooser(page).getByRole('link', { name: new RegExp(`^${app} `) });
/** The rows of numbers of a car, "3 passengers", one text per box. */
const specsOf = (car: Locator): Locator =>
  car.getByRole('listitem').filter({ has: car.page().locator('.ld-figure') });

/** Three workers may share the dev server, which compiles a page, and the chooser, on the first request. */
const SLOW_START = 90_000;

const scrollsSideways = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );

/** Whether every photo of the cars has loaded: the browser has its pixels. */
async function expectPhotosLoaded(page: Page, count: number): Promise<void> {
  const photos = main(page).locator('section[id^="seat-"] img');
  await expect(photos).toHaveCount(count);
  for (const photo of await photos.all()) {
    await photo.scrollIntoViewIfNeeded();
    await expect
      .poll(
        () => photo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth),
        {
          // The dev server makes each size of an image on its first request.
          timeout: 30_000,
        },
      )
      .toBeGreaterThan(0);
  }
}

/**
 * Waits until the page has the cars and the channels of the seed: the web may ask before the api is up, and then keeps
 * an empty answer for 60 seconds at most (NFR5).
 */
async function waitForSeed({ request }: { request: APIRequestContext }): Promise<void> {
  await expect
    .poll(
      async () => {
        const { html } = await htmlOf(request, '/en/cars');
        return html.includes('Toyota Vios') && html.includes('https://wa.me/');
      },
      { timeout: 90_000, intervals: [1_000, 5_000] },
    )
    .toBe(true);
}

test.describe('the page of the cars on the seed @local', () => {
  test.beforeEach(waitForSeed);
  test.describe.configure({ timeout: 180_000 });

  test('AC1 AC21 the breadcrumb, the H1, the lead, two jump buttons, then a full block for each vehicle type, in order', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openHydrated(page, '/en/cars', SLOW_START);

    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(SEO.en.name);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SEO.en.h1);
    await expect(main(page).getByText(SEO.en.lead)).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Car types' }).getByRole('link')).toHaveText(
      SEED_CARS.map(({ name }) => name),
    );
    expect(
      await main(page)
        .locator('section[id^="seat-"]')
        .evaluateAll((all) => all.map(({ id }) => id)),
    ).toEqual(SEED_CARS.map(({ code }) => code));

    for (const { code, name, seats, model, specs } of SEED_CARS) {
      const car = block(page, code);
      await expect(car.getByRole('heading', { level: 2 })).toHaveText(name);
      await expect(car.getByText(seats, { exact: true })).toBeVisible();
      await expect(car.getByText(model, { exact: true })).toBeVisible();
      await expect(photoOf(car)).toHaveAttribute('alt', `${name}: ${model}`);
      await expect(specsOf(car)).toHaveText([...specs]);
      const amenities = car.getByRole('list', { name: 'Amenities' }).getByRole('listitem');
      await expect(amenities).toHaveText(AMENITIES);
      await expect(amenities.locator('svg')).toHaveCount(AMENITIES.length);
      await expect(car.locator('.ld-from-price')).toHaveText(/^[\d,]+\sVND$/);
      await expect(askOf(car)).toHaveAccessibleName(`Ask for this car: ${name}`);
    }
    await expectPhotosLoaded(page, SEED_CARS.length);
    expect(errors).toEqual([]);
  });

  test('AC1 a jump button brings its block to the top of the screen, clear of the header', async ({
    page,
  }) => {
    for (const viewport of [PHONE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await openHydrated(page, '/en/cars', SLOW_START);
      await page
        .getByRole('navigation', { name: 'Car types' })
        .getByRole('link', { name: '7-seat car' })
        .click();

      await expect(page).toHaveURL(/\/en\/cars#seat-7$/);
      const car = block(page, 'seat-7');
      await expect(car.getByRole('img')).toBeInViewport();
      const bar = await page.getByRole('banner').boundingBox();
      await expect
        .poll(async () => Math.round((await photoOf(car).boundingBox())?.y ?? -1))
        .toBeGreaterThanOrEqual(Math.round((bar?.y ?? 0) + (bar?.height ?? 0)));
    }
  });

  test('AC1 from 900 px the photo and the text change sides from one block to the next; under it, the photo is above the text', async ({
    page,
  }) => {
    const placesOf = async (code: string) => {
      const car = block(page, code);
      const photo = await photoOf(car).boundingBox();
      const name = await car.getByRole('heading', { level: 2 }).boundingBox();
      if (!photo || !name) throw new Error(`${code} has no photo or no name`);
      return { photo, name };
    };
    for (const viewport of [SIDE_BY_SIDE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await page.goto('/en/cars');

      const first = await placesOf('seat-4');
      expect(first.photo.x + first.photo.width).toBeLessThan(first.name.x);
      const second = await placesOf('seat-7');
      expect(second.name.x + second.name.width).toBeLessThan(second.photo.x);
    }
    await page.setViewportSize({ width: SIDE_BY_SIDE.width - 1, height: 800 });
    for (const { code } of SEED_CARS) {
      const { photo, name } = await placesOf(code);
      expect(photo.y + photo.height).toBeLessThanOrEqual(name.y);
    }
  });

  test('AC2 the "From" price is the lowest of the car among the cards of the route list, written as there', async ({
    page,
  }) => {
    const amount = (text: string) => Number(text.replace(/\D/g, ''));
    await page.goto('/en/cars');
    const seat4 = block(page, 'seat-4');
    const shown = await seat4.locator('.ld-from-price').innerText();
    await expect(seat4.getByText('From', { exact: true })).toBeVisible();
    await expect(seat4.getByText(/^~\$\d+$/)).toBeVisible();

    await seat4.getByRole('link', { name: 'See routes and prices' }).click();

    await page.waitForURL('**/en/routes', { timeout: SLOW_START });
    const prices = await page
      .locator('.ld-route-card__price')
      .filter({ hasText: '4 seats' })
      .evaluateAll((all) =>
        all.map((column) => /[\d,]+\sVND/.exec(column.textContent ?? '')?.[0] ?? ''),
      );
    expect(prices).toContain(shown);
    expect(amount(shown)).toBe(Math.min(...prices.map(amount)));
  });

  test('AC4 "Hỏi xe này" of the 4-seat car opens the chooser with the three lines of the SPEC, and WhatsApp sends one generate_lead with cars_ask', async ({
    page,
  }) => {
    await stubChats(page.context());
    await openHydrated(page, '/vi/cars', SLOW_START);

    await askOf(block(page, 'seat-4')).click();
    await expect(chooser(page)).toBeVisible({ timeout: SLOW_START });
    const whatsApp = inChooser(page, 'WhatsApp');
    expect(messageOf((await whatsApp.getAttribute('href')) ?? undefined)).toBe(
      [
        'Xin chào Lantern Drivers, tôi muốn đặt xe riêng.',
        '• Loại xe: Xe 4 chỗ',
        'Private car request: 4-seat car.',
      ].join('\n'),
    );
    await clickChat(page, whatsApp);

    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'whatsapp', lead_location: 'cars_ask' }]);
  });

  test('AC4 in English each button names its own car, with no line for the owner, and the floating button names none', async ({
    page,
  }) => {
    const messageInChooser = async () => {
      await expect(chooser(page)).toBeVisible({ timeout: SLOW_START });
      return messageOf((await inChooser(page, 'WhatsApp').getAttribute('href')) ?? undefined);
    };
    await openHydrated(page, '/en/cars', SLOW_START);

    for (const { code, name } of SEED_CARS) {
      await askOf(block(page, code)).click();
      expect(await messageInChooser()).toBe(
        `Hello Lantern Drivers, I'd like to book a private car.\n• Car: ${name}`,
      );
      await page.keyboard.press('Escape');
      await expect(chooser(page)).toBeHidden();
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('.ld-chatfab').click();
    expect(await messageInChooser()).toBe("Hello Lantern Drivers, I'd like to book a private car.");
  });

  test('AC5 the page ends with the call to action: every channel of the admin, a message that names no car, and cars_cta', async ({
    page,
  }) => {
    await stubChats(page.context());
    await openHydrated(page, '/en/cars', SLOW_START);
    const cta = main(page).getByRole('region', { name: 'Not sure which car?', exact: true });

    await expect(
      cta.getByText('Tell us how many people and suitcases; we pick the car for you.'),
    ).toBeVisible();
    await expect(channelButtonsOf(cta)).toHaveCount(7);
    const whatsApp = cta.getByRole('link', { name: 'WhatsApp' });
    expect(messageOf((await whatsApp.getAttribute('href')) ?? undefined)).toBe(
      "Hello Lantern Drivers, I'd like to book a private car.",
    );
    await clickChat(page, whatsApp);

    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'whatsapp', lead_location: 'cars_cta' }]);
  });
});

test.describe('the page of the cars with no JavaScript @local', () => {
  test.beforeEach(waitForSeed);
  test.use({ javaScriptEnabled: false });
  test.describe.configure({ timeout: 180_000 });

  test('AC11 NFR15 with no JavaScript, the page has every text and link, a jump button reaches its block, and "Ask for this car" opens the Contact page', async ({
    page,
  }) => {
    await page.goto('/en/cars');

    for (const { code, name, model, specs } of SEED_CARS) {
      const car = block(page, code);
      await expect(car.getByRole('heading', { level: 2 })).toHaveText(name);
      await expect(car.getByText(model, { exact: true })).toBeVisible();
      await expect(specsOf(car)).toHaveText([...specs]);
      await expect(car.getByRole('link', { name: 'See routes and prices' })).toHaveAttribute(
        'href',
        '/en/routes',
      );
    }
    await expect(main(page).getByRole('button')).toHaveCount(0);

    const jump = page.getByRole('navigation', { name: 'Car types' });
    await jump.getByRole('link', { name: '7-seat car' }).click();
    await expect(page).toHaveURL(/#seat-7$/);
    await expect(block(page, 'seat-7').getByRole('img')).toBeInViewport();

    await block(page, 'seat-4').getByRole('link', { name: 'Ask for this car: 4-seat car' }).click();
    await expect(page).toHaveURL(/\/en\/contact$/, { timeout: SLOW_START });
  });
});

test.describe('the SEO of the page of the cars @local', () => {
  test.beforeEach(waitForSeed);
  test.describe.configure({ timeout: 180_000 });

  for (const locale of ['en', 'vi'] as const) {
    test(`AC11 /${locale}/cars has the title, meta description, headings and lead of the SPEC, and the photo of the first car as its shared image`, async ({
      request,
      baseURL,
    }) => {
      const { status, html } = await htmlOf(request, `/${locale}/cars`);
      const head = headOf(html);
      const { title, description, h1, h2, lead, alt } = SEO[locale];

      expect(status).toBe(200);
      expect(titlesOf(head)).toEqual([`${title} · Lantern Drivers`]);
      expect(metaContents(head, 'description')).toEqual([description]);
      expect(metaContents(head, 'og:title')).toEqual([title]);
      expect(metaContents(head, 'og:description')).toEqual([description]);
      expect(metaContents(head, 'robots').join()).not.toContain('noindex');
      const image = `${originOf(baseURL)}/media/${SEED_PHOTO.file}`;
      expect(metaContents(head, 'og:image')).toEqual([image]);
      expect(metaContents(head, 'og:image:width')).toEqual([String(SEED_PHOTO.width)]);
      expect(metaContents(head, 'og:image:height')).toEqual([String(SEED_PHOTO.height)]);
      expect(metaContents(head, 'og:image:alt')).toEqual([alt]);
      expect((await request.get(image)).headers()['content-type']).toBe('image/jpeg');

      const headings = headingsOf(html.slice(html.indexOf('<main'), html.indexOf('</main>')));
      expect(headings).toEqual([{ level: 1, text: h1 }, ...h2.map((text) => ({ level: 2, text }))]);
      expect(html).toContain(lead);
    });

    test(`AC11 /${locale}/cars has one JSON-LD: a WebPage with its breadcrumb and the photo, and no Product, Offer or Car`, async ({
      request,
      baseURL,
    }) => {
      const origin = originOf(baseURL);
      const url = `${origin}/${locale}/cars`;
      const graph = graphOf((await htmlOf(request, `/${locale}/cars`)).html);
      const { title, description, home, name } = SEO[locale];

      expect(graph.map((node) => node['@type'])).toEqual([
        'Organization',
        'WebSite',
        'WebPage',
        'BreadcrumbList',
        'ImageObject',
      ]);
      expect(nodeOf(graph, 'WebPage')).toMatchObject({
        url,
        name: title,
        description,
        inLanguage: locale,
        breadcrumb: { '@id': `${url}#breadcrumb` },
        primaryImageOfPage: { '@id': nodeOf(graph, 'ImageObject')?.['@id'] },
      });
      expect(nodeOf(graph, 'BreadcrumbList')).toMatchObject({
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { position: 1, name: home, item: `${origin}/${locale}` },
          { position: 2, name, item: url },
        ],
      });
      expect(nodeOf(graph, 'ImageObject')).toMatchObject({
        url: `${origin}/media/${SEED_PHOTO.file}`,
        width: SEED_PHOTO.width,
        height: SEED_PHOTO.height,
      });
    });
  }

  test('AC11 each language has its own title and description, its lang, its canonical, its hreflang and its place in the sitemap', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const versions = {
      ...Object.fromEntries(LOCALES.map((locale) => [tagOf(locale), `${origin}/${locale}/cars`])),
      'x-default': `${origin}/en/cars`,
    };
    const webDir = dirname(test.info().project.testDir);
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const locale of LOCALES) {
      const url = `${origin}/${locale}/cars`;
      const { status, html } = await htmlOf(request, `/${locale}/cars`);
      const head = headOf(html);
      const words = readMessages(webDir, locale).Cars as Record<string, string>;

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
    expect(xml).not.toMatch(/<(lastmod|changefreq|priority)>/);
    const entries = sitemapUrlsOf(xml).filter(({ loc }) => loc.endsWith('/cars'));
    expect(entries).toEqual(
      LOCALES.map((locale) => ({ loc: `${origin}/${locale}/cars`, links: versions })),
    );
  });
});

// A web of its own on a stub api, a production build, with the vehicle types, the routes and the settings each test
// chooses: the steps below run in order on the same server. The stub passes every other request, and what no test has
// chosen yet, on to the api this machine starts.
const PORTS = STUB_SITE_PORTS.cars;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** The routes of a language with a price of the 4-seat car each, in the order of the admin, and none of the 7-seat car. */
const routesAt =
  (...seat4: readonly number[]) =>
  (locale: string) => {
    const list = routeListOf(locale);
    return {
      ...list,
      routes: seat4.map((vnd, index) => ({
        ...list.routes[index],
        prices: [{ vehicleType: 'seat-4', vnd }] satisfies StubPrices,
      })),
    };
  };

test.describe('the page of the cars on chosen data @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 600_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;
  let seedSettings: Settings | undefined;
  /** The vehicle types of the seed, by language. */
  const seedCars = new Map<string, ReturnType<typeof bareVehicleTypes>>();

  const seedCarsOf = (locale: string) => seedCars.get(locale) ?? bareVehicleTypes(locale);

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const settings = await fetch(`${API_URL}/api/v1/site-settings`);
    expect(settings.status).toBe(200);
    seedSettings = (await settings.json()) as Settings;
    for (const locale of LOCALES) {
      const cars = await fetch(`${API_URL}/api/v1/vehicle-types?locale=${locale}`);
      expect(cars.status).toBe(200);
      seedCars.set(locale, (await cars.json()) as ReturnType<typeof bareVehicleTypes>);
    }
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

  /** Waits until /en/cars says what the api now does, within the 30 seconds of NFR4. */
  async function waitForPage(
    request: APIRequestContext,
    mark: (html: string) => boolean,
  ): Promise<void> {
    await expect
      .poll(async () => mark((await htmlOf(request, `${WEB_URL}/en/cars`)).html), {
        timeout: 30_000,
        intervals: [500],
      })
      .toBe(true);
  }

  test('NFR5 while the web has never read the vehicle types, the page answers 500 with noindex, and the sitemap still has it', async ({
    request,
  }) => {
    api?.setVehicleTypesMode({ kind: 'fail' });

    const { status, html } = await htmlOf(request, `${WEB_URL}/en/cars`);

    expect(status).toBe(500);
    expect(html).toContain('noindex');
    const { html: xml } = await htmlOf(request, `${WEB_URL}/sitemap.xml`);
    expect(sitemapUrlsOf(xml).filter(({ loc }) => loc.endsWith('/cars'))).toHaveLength(6);
  });

  test('AC2 the 4-seat car starts from 450,000 VND of the visible routes, and the 7-seat car, which no route prices, has neither a price nor the link', async ({
    page,
    request,
  }) => {
    api?.setVehicleTypesMode({ kind: 'answer', bodyOf: seedCarsOf });
    api?.setRouteListMode({ kind: 'answer', bodyOf: routesAt(1_200_000, 450_000) });
    await refresh(request, ['routes']);
    await refresh(request, ['fleet']);
    await waitForPage(request, (html) => html.includes('450,000'));
    await page.goto(`${WEB_URL}/en/cars`);

    const seat4 = block(page, 'seat-4');
    await expect(seat4.locator('.ld-from-price')).toHaveText('450,000 VND');
    await expect(seat4.getByText('~$17', { exact: true })).toBeVisible();
    await expect(seat4.getByRole('link', { name: 'See routes and prices' })).toHaveAttribute(
      'href',
      '/en/routes',
    );
    const seat7 = block(page, 'seat-7');
    await expect(seat7.locator('.ld-from-price')).toHaveCount(0);
    await expect(seat7.getByText('From', { exact: true })).toHaveCount(0);
    await expect(seat7.getByRole('link')).toHaveCount(0);
    await expect(askOf(seat7)).toBeVisible();
  });

  test('AC2 a price the admin changes shows within 30 seconds', async ({ page, request }) => {
    api?.setRouteListMode({ kind: 'answer', bodyOf: routesAt(1_200_000, 380_000) });
    await refresh(request, ['routes']);
    await waitForPage(request, (html) => html.includes('380,000'));
    await page.goto(`${WEB_URL}/en/cars`);

    await expect(block(page, 'seat-4').locator('.ld-from-price')).toHaveText('380,000 VND');
  });

  test('AC3 a 7-seat car with nothing filled in keeps its name, seats, passengers and button, with a band of colour for the photo', async ({
    page,
    request,
  }) => {
    api?.setVehicleTypesMode({
      kind: 'answer',
      bodyOf: (locale) => ({
        locale,
        vehicleTypes: seedCarsOf(locale).vehicleTypes.map((car) =>
          car.code === 'seat-7' ? { ...car, ...NO_CAR_DETAILS } : car,
        ),
      }),
    });
    await refresh(request, ['fleet']);
    await waitForPage(request, (html) => !html.includes('Toyota Innova'));
    for (const viewport of [PHONE, DESKTOP]) {
      await page.setViewportSize(viewport);
      await openHydrated(page, `${WEB_URL}/en/cars`);

      const car = block(page, 'seat-7');
      await expect(car.getByRole('heading', { level: 2 })).toHaveText('7-seat car');
      await expect(car.getByText('7 seats', { exact: true })).toBeVisible();
      await expect(specsOf(car)).toHaveText(['6 passengers']);
      await expect(askOf(car)).toBeVisible();
      await expect(photoOf(car)).toHaveCount(0);
      await expect(car.getByRole('list', { name: 'Amenities' })).toHaveCount(0);
      await expect(car.getByRole('listitem')).toHaveCount(1);
      // The place of the photo keeps its size, as on the block of the other car.
      const band = await car.locator('[aria-hidden="true"]').first().boundingBox();
      const photo = await photoOf(block(page, 'seat-4')).boundingBox();
      expect(Math.round(band?.height ?? 0)).toBe(Math.round(photo?.height ?? -1));
    }
  });

  test('AC11 with no photo of any car, the page shares the image of its language, with no ImageObject', async ({
    request,
  }) => {
    api?.setVehicleTypesMode({ kind: 'answer', bodyOf: bareVehicleTypes });
    await refresh(request, ['fleet']);
    await waitForPage(request, (html) => !html.includes('Toyota Vios'));

    const { html } = await htmlOf(request, `${WEB_URL}/en/cars`);
    expect(metaContents(headOf(html), 'og:image')).toEqual([
      expect.stringMatching(new RegExp(`^${WEB_URL}/en/opengraph-image`)),
    ]);
    expect(nodeOf(graphOf(html), 'ImageObject')).toBeUndefined();
  });

  test('NFR5 when the api then fails, the page keeps the last vehicle types it read', async ({
    page,
    request,
  }) => {
    api?.setVehicleTypesMode({ kind: 'answer', bodyOf: seedCarsOf });
    await refresh(request, ['fleet']);
    await waitForPage(request, (html) => html.includes('Toyota Innova'));
    api?.setVehicleTypesMode({ kind: 'fail' });
    await refresh(request, ['fleet']);

    const response = await page.goto(`${WEB_URL}/en/cars`);

    expect(response?.status()).toBe(200);
    await expect(block(page, 'seat-4')).toContainText('Toyota Vios');
    await expect(block(page, 'seat-7')).toContainText('Toyota Innova');
    api?.setVehicleTypesMode({ kind: 'answer', bodyOf: seedCarsOf });
    await refresh(request, ['fleet']);
  });

  test('NFR3 on a phone of 412 px, the whole photo of the first car is on the first screen, and it is the largest paint', async ({
    page,
  }) => {
    await page.setViewportSize(LIGHTHOUSE_PHONE);
    await page.goto(`${WEB_URL}/en/cars`);

    const photo = photoOf(block(page, 'seat-4'));
    const box = await photo.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? Infinity)).toBeLessThanOrEqual(LIGHTHOUSE_PHONE.height);
    await expect(photo).toHaveAttribute('fetchpriority', 'high');
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            new Promise<string | null>((resolve) => {
              new PerformanceObserver((list) => {
                const last = list.getEntries().at(-1) as PerformanceEntry & { element?: Element };
                resolve(last.element?.getAttribute('alt') ?? null);
              }).observe({ type: 'largest-contentful-paint', buffered: true });
            }),
        ),
      )
      .toBe(SEO.en.alt);
  });

  for (const holidayTheme of ['default', 'christmas'] as const) {
    test(`AC18 axe finds no violation, ${holidayTheme} theme, light and dark, on a phone and a desktop`, async ({
      page,
      request,
    }) => {
      api?.setMode({ kind: 'answer', body: { ...seedSettings, holidayTheme } });
      await refresh(request, ['brand', 'holiday-theme']);
      await waitForPage(
        request,
        (html) => html.includes(`data-holiday="${holidayTheme}"`) && html.includes('Toyota Innova'),
      );
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        for (const viewport of [PHONE, DESKTOP]) {
          await page.setViewportSize(viewport);
          await openHydrated(page, `${WEB_URL}/en/cars`);
          await expect(page.locator('html')).toHaveAttribute('data-mode', colorScheme);

          const { violations } = await scanWcag(page);
          expect(violations, `${colorScheme} at ${viewport.width} px`).toEqual([]);
        }
      }
    });
  }

  test('AC18 at 390 px in every language, nothing scrolls sideways or is cut, and every touch target is 44 px at least', async ({
    page,
    request,
  }) => {
    api?.setRouteListMode({
      kind: 'answer',
      // The widest prices of the web: eight digits.
      bodyOf: (locale) => ({
        ...routeListOf(locale),
        routes: routeListOf(locale)
          .routes.slice(0, 1)
          .map((route) => ({ ...route, prices: bothCars(12_500_000, 13_500_000) })),
      }),
    });
    await refresh(request, ['routes']);
    await waitForPage(request, (html) => html.includes('13,500,000'));
    await page.setViewportSize(PHONE);
    for (const locale of LOCALES) {
      await openHydrated(page, `${WEB_URL}/${locale}/cars`);

      expect(await scrollsSideways(page), locale).toBe(false);
      expect(await cutTexts(page), locale).toEqual([]);
      expect(await smallTargets(page), locale).toEqual([]);
    }
  });

  test('NFR15 at 320 px in every language, the page does not scroll sideways and no text is cut', async ({
    page,
  }) => {
    await page.setViewportSize(NARROWEST);
    for (const locale of LOCALES) {
      await openHydrated(page, `${WEB_URL}/${locale}/cars`);

      expect(await scrollsSideways(page), locale).toBe(false);
      expect(await cutTexts(page), locale).toEqual([]);
    }
  });

  test('AC1 the labels of the numbers never break inside a word, from 320 px to 1440 px', async ({
    page,
  }) => {
    for (const width of [320, 360, 390, 412, 900, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${WEB_URL}/en/cars`);

      const broken = await page.evaluate(() =>
        [...document.querySelectorAll('section[id^="seat-"] li')].flatMap((item) => {
          const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
          const words: string[] = [];
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            for (const { 0: word, index } of (node.textContent ?? '').matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(node, index);
              range.setEnd(node, index + word.length);
              // A hyphen, as in "Wi-Fi", may end a line.
              if (range.getClientRects().length > 1 && !word.includes('-')) words.push(word);
            }
          }
          return words;
        }),
      );
      expect(broken, `${width} px`).toEqual([]);
    }
  });

  test('AC18 the keyboard reaches every control of the page, with a ring on each', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openHydrated(page, `${WEB_URL}/en/cars`);
    // Each of these is a link until its part of the page hydrates: a pass that starts before loses the focus with it.
    for (const { code } of SEED_CARS) await expect(askOf(block(page, code))).toBeVisible();
    await expect(main(page).getByRole('button', { name: 'WeChat' })).toBeVisible();
    await expect(
      page.getByRole('contentinfo').getByRole('button', { name: 'WeChat' }),
    ).toBeVisible();
    await expect(page.locator('button.ld-chatfab')).toBeVisible();

    expect(await keyboardPass(page)).toEqual({ withoutRing: [], unreached: [] });
  });

  test('AC4 AC5 with no channel, there is neither "Ask for this car" nor the call to action, and the rest stays', async ({
    page,
    request,
  }) => {
    api?.setMode({ kind: 'answer', body: { ...seedSettings, contactChannels: {} } });
    await refresh(request, ['brand']);
    await waitForPage(request, (html) => !html.includes('wa.me'));
    await page.goto(`${WEB_URL}/en/cars`);

    await expect(main(page).getByRole('heading', { level: 2 })).toHaveText([
      '4-seat car',
      '7-seat car',
      'Meet the drivers',
    ]);
    await expect(main(page).getByText('Ask for this car')).toHaveCount(0);
  });
});
