import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import { collectErrors, ENGINES, newEngineContext } from './support/engines';
import { test } from './support/fixtures';
import {
  FULL_STOPS,
  JOURNEY_SETTINGS,
  JOURNEY_SLUGS,
  journeyRoute,
  stubPhotos,
} from './support/journey-data';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-140 (Story PCAR-145). The stops of a route page as a journey (USR-ROUT02.16): a band from edge to edge, from
// the origin through the stops of the admin to the destination, with a photo of 3:2 per stop (AC15) or the ld-photo
// placeholder (AC16); the car that drives with the scroll (AC17), and the photos that rise into view (AC18), both still
// on a device that reduces motion and in a browser with no scroll-driven animations.
//
// It runs on the production build, whose CSS is not that of `next dev`, on a stub api: hence the tag @local.

const PORTS = STUB_SITE_PORTS.routeJourney;
const WEB_URL = `http://localhost:${PORTS.web}`;
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const SCREENS = [
  ['390 px', PHONE],
  ['1440 px', DESKTOP],
] as const;

const urlOf = (slug: string, locale = 'en') => `${WEB_URL}/${locale}/routes/${slug}`;

/** The band of the stops. */
const band = (page: Page): Locator =>
  page.getByRole('region', { name: 'Stops along the way', exact: true });

/** The rows of the journey: the origin, the stops, the destination. */
const rows = (page: Page): Locator => band(page).locator('ol > li');

const photos = (page: Page): Locator => band(page).locator('ol img');

/** Where an element lies on the page, and its size, as laid out: a transform does not count. */
function layoutOf(locator: Locator): Promise<{ top: number; height: number }> {
  return locator.evaluate((element) => {
    const target = element as HTMLElement;
    let top = 0;
    for (
      let node: HTMLElement | null = target;
      node;
      node = node.offsetParent as HTMLElement | null
    )
      top += node.offsetTop;
    return { top, height: target.offsetHeight };
  });
}

/** Scrolls the page to `y`, as far as it goes, and waits for the frame that draws it. */
async function scrollTo(page: Page, y: number): Promise<void> {
  await page.evaluate(async (top) => {
    window.scrollTo({ top, behavior: 'instant' });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, y);
}

/**
 * How much of the page shows at once, for a scroll-driven animation: the screen without its `scroll-padding`, which
 * holds the contact bar below 900px. So a photo starts to rise as it comes out from behind the bar.
 */
function scrollport(page: Page): Promise<number> {
  return page.evaluate(() => {
    const { scrollPaddingBottom } = getComputedStyle(document.documentElement);
    return document.documentElement.clientHeight - (Number.parseFloat(scrollPaddingBottom) || 0);
  });
}

/** Scrolls until the journey has crossed `share` of the screen: 0 as it comes in at the bottom, 1 as it leaves. */
async function coverJourney(page: Page, share: number): Promise<void> {
  const journey = await layoutOf(band(page).locator('ol').locator('..'));
  const screen = await scrollport(page);
  await scrollTo(page, journey.top - screen + share * (journey.height + screen));
}

/** Scrolls until `share` of a photo has come in at the bottom of the screen. */
async function enterPhoto(page: Page, photo: Locator, share: number): Promise<void> {
  const { top, height } = await layoutOf(photo);
  await scrollTo(page, top - (await scrollport(page)) + share * height);
}

/** The middle of the car, down from the middle of the name of the origin, as a share of the way to the destination. */
async function carShare(page: Page): Promise<number> {
  const middleOf = async (locator: Locator) => {
    const box = (await locator.boundingBox())!;
    return box.y + box.height / 2;
  };
  const start = await middleOf(rows(page).first());
  const end = await middleOf(rows(page).last());
  return ((await middleOf(band(page).locator('[data-icon="car"]'))) - start) / (end - start);
}

/** How a photo is drawn: its opacity, and how far it lies under its place. */
function drawnAs(photo: Locator): Promise<{ opacity: number; down: number }> {
  return photo.evaluate((element) => {
    const { opacity, transform } = getComputedStyle(element);
    return { opacity: Number(opacity), down: new DOMMatrix(transform).m42 };
  });
}

/** The car at the start and every photo clear and in its place, wherever the page has scrolled to. */
async function expectStill(page: Page): Promise<void> {
  for (const share of [0, 0.25, 0.5, 0.75]) {
    await coverJourney(page, share);
    expect(await carShare(page), `the car at cover ${share}`).toBeCloseTo(0, 2);
    for (const photo of await photos(page).all())
      expect(await drawnAs(photo)).toEqual({ opacity: 1, down: 0 });
  }
}

test.describe('the journey of the stops of a route page @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;
  let webDir = '';

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: JOURNEY_SETTINGS });
    api.setRouteMode({ kind: 'answer', bodyOf: journeyRoute });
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

  test('AC15 goes from the origin through the 3 stops, in the order of the admin, to the destination', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto(urlOf(JOURNEY_SLUGS.full));

    const heading = band(page).getByRole('heading', { level: 2 });
    await expect(heading).toHaveText('Stops along the way');
    await expect(
      band(page).getByText('In the order you pass them, from Hue to Hoi An.', { exact: true }),
    ).toBeVisible();
    await expect(rows(page)).toHaveText([
      'Hue Start',
      ...FULL_STOPS.map(
        ({ name, description }, index) => `Stop ${index + 1} of 3${name}${description}`,
      ),
      'Hoi An Arrive',
    ]);
    await expect(band(page).getByRole('heading', { level: 3 })).toHaveText(
      FULL_STOPS.map(({ name }) => name),
    );
    expect(errors).toEqual([]);
  });

  test('AC15 the lead of the French page', async ({ page }) => {
    await page.goto(urlOf(JOURNEY_SLUGS.full, 'fr'));

    await expect(page.locator('#stops')).toContainText(
      'Dans l’ordre de votre passage (Hue – Hoi An).',
    );
  });

  for (const width of [320, 390, 600, 899, 900, 1024, 1440]) {
    test(`AC15 at ${width} px, a band from edge to edge, with the photo ${width < 900 ? 'above' : 'on the right of'} the text`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(urlOf(JOURNEY_SLUGS.full));

      const screen = await page.evaluate(() => ({
        visible: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
        page: getComputedStyle(document.body).backgroundColor,
      }));
      expect(screen.content).toBe(screen.visible);
      expect(await band(page).boundingBox()).toMatchObject({ x: 0, width: screen.visible });
      expect(
        await band(page).evaluate((element) => getComputedStyle(element).backgroundColor),
      ).not.toBe(screen.page);

      for (const index of [1, 2, 3]) {
        const row = rows(page).nth(index);
        const text = (await row.locator('div').boundingBox())!;
        const photo = (await row.locator('img').boundingBox())!;
        expect(photo.width / photo.height).toBeCloseTo(3 / 2, 1);
        if (width < 900) {
          expect(photo.y + photo.height).toBeLessThan(text.y);
          expect(photo.width).toBeCloseTo(width - 76, 0);
        } else {
          expect(text.x + text.width).toBeLessThan(photo.x);
          expect(text.width).toBeCloseTo(photo.width, 0);
          expect(photo.width).toBeCloseTo(Math.min(512, width / 2 - 88), 0);
        }
      }
    });
  }

  test('AC16 a stop with no photo and no text has the placeholder of 3:2, its label and its name', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(urlOf(JOURNEY_SLUGS.bare));

    const stop = rows(page).nth(2);
    await expect(stop).toHaveText('Stop 2 of 2Marble Mountains');
    await expect(stop.locator('img')).toHaveCount(0);
    const placeholder = stop.locator('[aria-hidden="true"]');
    await expect(placeholder).toHaveCount(1);
    expect(
      await placeholder.evaluate((element) => getComputedStyle(element).backgroundImage),
    ).toContain('gradient');
    const box = (await placeholder.boundingBox())!;
    const photo = (await photos(page).first().boundingBox())!;
    expect(box.width).toBeCloseTo(photo.width, 0);
    expect(box.height).toBeCloseTo(photo.height, 0);
  });

  test('AC16 a route with no stop has no band', async ({ page }) => {
    const response = await page.goto(urlOf(JOURNEY_SLUGS.none));

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('#stops')).toHaveCount(0);
  });

  for (const [name, viewport] of SCREENS) {
    test(`AC17 at ${name}, the car drives from the origin at cover 25% to the destination at cover 75%, and back`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(urlOf(JOURNEY_SLUGS.full));

      for (const [cover, share] of [
        [0.1, 0],
        [0.25, 0],
        [0.5, 0.5],
        [0.75, 1],
        [0.9, 1],
        [0.5, 0.5],
        [0.25, 0],
      ] as const) {
        await coverJourney(page, cover);
        expect(await carShare(page), `at cover ${cover}`).toBeCloseTo(share, 2);
      }
    });

    test(`AC18 at ${name}, a photo rises 24 px and clears as it scrolls into the screen`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(urlOf(JOURNEY_SLUGS.full));

      for (const photo of await photos(page).all()) {
        await enterPhoto(page, photo, 0);
        const before = await drawnAs(photo);
        expect(before.opacity).toBeCloseTo(0.35, 1);
        expect(Math.abs(before.down - 24)).toBeLessThan(1);

        await enterPhoto(page, photo, 0.35);
        const halfway = await drawnAs(photo);
        expect(halfway.opacity).toBeCloseTo(0.675, 1);
        expect(Math.abs(halfway.down - 12)).toBeLessThan(1);

        await enterPhoto(page, photo, 0.71);
        expect(await drawnAs(photo)).toEqual({ opacity: 1, down: 0 });
      }
    });

    test(`AC17 AC18 at ${name}, on a device that reduces motion, the car stays at the origin and every photo is clear`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(urlOf(JOURNEY_SLUGS.full));

      await expectStill(page);
    });
  }

  test('AC18 in a browser with no scroll-driven animations, the car stays at the origin and every photo is clear', async () => {
    const browser = await ENGINES.firefox.launch({
      firefoxUserPrefs: { 'layout.css.scroll-driven-animations.enabled': false },
    });
    try {
      const context = await newEngineContext(browser, { viewport: DESKTOP });
      const page = await context.newPage();
      await stubPhotos(page, webDir);
      await page.goto(urlOf(JOURNEY_SLUGS.full));

      expect(await page.evaluate(() => CSS.supports('animation-timeline: view()'))).toBe(false);
      await expectStill(page);
    } finally {
      await browser.close();
    }
  });
});
