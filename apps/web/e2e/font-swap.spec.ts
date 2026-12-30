import { expect, type Page, type Response } from '@playwright/test';

import { test } from './support/fixtures';

// PCAR-198 (AC39 and NFR4 of PCAR-8): the web font may come after the first paint, and the home page (USR-HOME01) then
// keeps its layout. With `font-display: swap`, the title of /en went from 2 to 3 lines on a phone of 412 px and pushed
// the message bar down by 40 px. Each test holds the font files, reads the page, lets the files go and reads it again.

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
/** The small phone, the usual phone, the Moto G Power of Lighthouse, and the desktop of the design. */
const WIDTHS = [360, 390, 412, 1440] as const;
const HEIGHT = 823;

const isFont = (url: URL) => url.pathname.endsWith('.woff2');

/** Holds every font file of the page until `release`, which resolves once the browser has the files it asked for. */
async function holdFonts(page: Page) {
  let open = () => {};
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const arrivals: Promise<Error | null>[] = [];
  page.on('response', (response: Response) => {
    if (isFont(new URL(response.url()))) arrivals.push(response.finished());
  });
  let asked = 0;
  await page.route(isFont, async (route) => {
    asked += 1;
    await gate;
    await route.fallback();
  });
  return {
    release: async () => {
      expect(asked, 'the page asks for a font file').toBeGreaterThan(0);
      open();
      await expect.poll(() => arrivals.length).toBeGreaterThanOrEqual(asked);
      expect(await Promise.all(arrivals)).toEqual(arrivals.map(() => null));
    },
  };
}

/** A device with no Arial, such as an Android phone or the CI machine: the fallback face of base.css names no font. */
async function withoutArial(page: Page) {
  await page.route('**/*', async (route) => {
    if (!['document', 'stylesheet'].includes(route.request().resourceType())) {
      await route.fallback();
      return;
    }
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /local\((["']?)Arial\1\)/g,
      'local("No Such Font")',
    );
    await route.fulfill({ response, body });
  });
}

/** Records the value of every layout shift from the start of the load, none of which follows an input here. */
async function watchShifts(page: Page) {
  await page.addInitScript(() => {
    const shifts: number[] = [];
    Object.assign(window, { shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[])
        shifts.push(entry.value);
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

/**
 * The height of the title, which is that of its lines, the top of the message bar, and the layout shifts so far, once
 * two frames are drawn.
 */
async function heroLayout(page: Page) {
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('form.ld-search')).toBeVisible();
  return page.evaluate(async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    await frame();
    await frame();
    const rectOf = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const { shifts } = window as unknown as { shifts: number[] };
    return {
      titleHeight: rectOf('h1').height,
      barTop: rectOf('form.ld-search').top,
      shifts: [...shifts],
    };
  });
}

/** Opens the page with its fonts held, and compares the hero before and after they arrive. */
async function expectSameHero(page: Page, path: string) {
  const fonts = await holdFonts(page);
  await watchShifts(page);
  // The preload of the font holds the load event back, so the test does not wait for that event.
  const response = await page.goto(path, { waitUntil: 'commit' });
  expect(response?.status()).toBe(200);
  const before = await heroLayout(page);

  await fonts.release();
  await page.waitForLoadState('load');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  expect(await heroLayout(page)).toEqual(before);
}

test.describe('PCAR-198 a web font that arrives after the first paint', () => {
  for (const width of WIDTHS) {
    test.describe(`at ${width} px`, () => {
      test.use({ viewport: { width, height: HEIGHT } });

      for (const locale of LOCALES) {
        test(`AC39 keeps the title and the message bar of /${locale} where they were`, async ({
          page,
        }) => {
          await expectSameHero(page, `/${locale}`);
        });
      }
    });
  }

  test.describe('on a device with no Arial, at 360 px', () => {
    test.use({ viewport: { width: 360, height: HEIGHT } });

    for (const locale of LOCALES) {
      test(`AC39 keeps the title and the message bar of /${locale} where they were`, async ({
        page,
      }) => {
        await withoutArial(page);
        await expectSameHero(page, `/${locale}`);
      });
    }
  });
});
