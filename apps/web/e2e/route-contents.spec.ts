import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import { collectErrors } from './support/engines';
import { test } from './support/fixtures';
import { htmlOf } from './support/html';
import { sidewaysScroll } from './support/price-layout';
import { ROUTE_SLUGS, routeDetailOf, routeListOf, STUB_SETTINGS } from './support/route-data';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-140 (Story PCAR-149). The introduction of a route page and the list of its sections beside it (USR-ROUT02.8,
// .22): from 900 px, "On this page" on the right, with a plain link to each section the page has, which also works with
// no JavaScript (AC9, AC10); the summary sentence in the lead style, then the intro of the admin, in lines of 68ch at
// most (AC11). The text of the summary itself is route-page.spec.ts.
//
// Tagged @local: the pages run on a web of their own, on a stub api with the data of support/route-data.ts.

const PORTS = STUB_SITE_PORTS.routeContents;
const WEB_URL = `http://localhost:${PORTS.web}`;
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** The rows of a route with every block: the text of the link and the id of its section. */
const ROWS = [
  ['Prices', 'prices'],
  ["What's included", 'included'],
  ['Airport pickup', 'airport'],
  ['Stops along the way', 'stops'],
  ['More routes', 'more'],
] as const;

/** The first words of the sentence the web builds, and the intro of the stub routes. */
const SENTENCE = /^Private car from /;
const INTRO = 'Your driver takes the coast road, straight to your hotel.';

const urlOf = (slug: string, locale = 'en') => `${WEB_URL}/${locale}/routes/${slug}`;

/** The list of sections, for whoever sees the page or hears it: a list with display none is not found. */
const contents = (page: Page): Locator =>
  page.getByRole('navigation', { name: 'On this page', exact: true });

const sentence = (page: Page): Locator => page.getByRole('main').getByText(SENTENCE);

/** The ids of the sections of the page, in its order. */
const sectionIds = (page: Page) =>
  page
    .getByRole('main')
    .locator('section[id]')
    .evaluateAll((sections) => sections.map(({ id }) => id));

const hrefsOf = (links: Locator) =>
  links.evaluateAll((all) => all.map((link) => link.getAttribute('href')));

const boxOf = async (locator: Locator) => (await locator.boundingBox())!;

/** The size, weight and line height of the text of an element. */
const typeOf = (locator: Locator) =>
  locator.evaluate((element) => {
    const { fontSize, fontWeight, lineHeight } = getComputedStyle(element);
    return `${fontSize} ${fontWeight} ${lineHeight}`;
  });

const styleOf = (locator: Locator, property: string) =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

/** The colour of a token on this page, as computed styles write it. */
const tokenColour = (page: Page, token: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = `var(${name})`;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, token);

/** The space between the plate with the name of the route and the summary sentence. */
const spaceUnderPlate = async (page: Page) => {
  const plate = await boxOf(page.getByRole('heading', { level: 1 }).locator('xpath=..'));
  return Math.round((await boxOf(sentence(page))).y - (plate.y + plate.height));
};

test.describe('the introduction of a route page on a stub api @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api);
    api.setMode({ kind: 'answer', body: STUB_SETTINGS });
    api.setRouteListMode({ kind: 'answer', bodyOf: routeListOf });
    api.setRouteMode({ kind: 'answer', bodyOf: routeDetailOf });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  async function open(page: Page, slug: string, locale = 'en'): Promise<void> {
    const response = await page.goto(urlOf(slug, locale));
    expect(response?.status(), slug).toBe(200);
  }

  /** The page went to the section of the id: its H2 is in the screen, and the URL names the section. */
  async function expectAt(page: Page, id: string): Promise<void> {
    await expect(page).toHaveURL(`${urlOf(ROUTE_SLUGS.full)}#${id}`);
    const section = page.locator(`#${id}`);
    await expect(section.getByRole('heading', { level: 2 })).toBeInViewport({ ratio: 1 });
    // The section starts at the top of the screen, or the page has no more to scroll.
    await expect
      .poll(() =>
        section.evaluate((element) => {
          const { scrollHeight, clientHeight, scrollTop } = document.documentElement;
          const atEnd = scrollTop + clientHeight >= scrollHeight - 1;
          return atEnd || Math.abs(element.getBoundingClientRect().top) <= 1;
        }),
      )
      .toBe(true);
  }

  test('AC9 at 1440 px, the list of sections stands on the right of the introduction, with its five rows', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.setViewportSize(DESKTOP);
    await open(page, ROUTE_SLUGS.full);

    const links = contents(page).getByRole('link');
    await expect(links).toHaveText(ROWS.map(([text]) => text));
    expect(await hrefsOf(links)).toEqual(ROWS.map(([, id]) => `#${id}`));

    const [list, text, prices] = await Promise.all(
      [contents(page), sentence(page), page.locator('#prices > div')].map(boxOf),
    );
    expect(list!.width).toBe(260);
    // Level with the introduction, 64 px at least from it, against the right of the column of 1136 px.
    expect(list!.y).toBeCloseTo(text!.y, 0);
    expect(list!.x).toBeGreaterThanOrEqual(text!.x + text!.width + 64);
    expect(list!.x + list!.width).toBeCloseTo(prices!.x + prices!.width - 32, 0);

    const title = contents(page).getByText('On this page', { exact: true });
    expect(await typeOf(title)).toBe('13px 700 18px');
    expect(await styleOf(title, 'color')).toBe(await tokenColour(page, '--ink-faint'));
    expect(await typeOf(links.first())).toBe('15px 600 22px');
    for (const link of await links.all())
      expect((await boxOf(link)).height).toBeGreaterThanOrEqual(32);
    expect(errors).toEqual([]);
  });

  test('AC9 a click on a row goes to its section', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    for (const [text, id] of ROWS) {
      await open(page, ROUTE_SLUGS.full);
      await contents(page).getByRole('link', { name: text, exact: true }).click();
      await expectAt(page, id);
    }
  });

  test('AC9 Enter on a row goes to its section, and each row is a tab stop in the order of the page', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    for (const [index, [text, id]] of ROWS.entries()) {
      await open(page, ROUTE_SLUGS.full);
      // The link back to the list of routes is the stop before the first row.
      await page.getByRole('main').getByRole('link', { name: 'All routes', exact: true }).focus();
      for (let tabs = 0; tabs <= index; tabs += 1) await page.keyboard.press('Tab');
      await expect(contents(page).getByRole('link', { name: text, exact: true })).toBeFocused();
      await page.keyboard.press('Enter');
      await expectAt(page, id);
    }
  });

  test('AC9 a row turns blue under the mouse, and has a focus ring with the keyboard', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, ROUTE_SLUGS.full);
    const row = contents(page).getByRole('link').first();

    expect(await styleOf(row, 'color')).toBe(await tokenColour(page, '--ink-muted'));
    expect(await styleOf(row, 'box-shadow')).toBe('none');
    await row.hover();
    expect(await styleOf(row, 'color')).toBe(await tokenColour(page, '--blue-text'));
    await page.getByRole('main').getByRole('link', { name: 'All routes', exact: true }).focus();
    await page.keyboard.press('Tab');
    await expect(row).toBeFocused();
    expect(await styleOf(row, 'box-shadow')).not.toBe('none');
  });

  test('AC9 the list is in the HTML of the server, after the introduction and before the prices', async ({
    request,
  }) => {
    const { html } = await htmlOf(request, urlOf(ROUTE_SLUGS.full));

    const introAt = html.indexOf(INTRO);
    const listAt = html.indexOf('aria-label="On this page"');
    const pricesAt = html.indexOf('id="prices"');
    expect(introAt).toBeGreaterThan(-1);
    expect(listAt).toBeGreaterThan(introAt);
    expect(pricesAt).toBeGreaterThan(listAt);
    const list = html.slice(listAt, html.indexOf('</nav>', listAt));
    expect([...list.matchAll(/href="([^"]*)"/g)].map(([, href]) => href)).toEqual(
      ROWS.map(([, id]) => `#${id}`),
    );
    // The part after # is for the browser only.
    expect(html).not.toMatch(/<link [^>]*href="[^"]*#/);
  });

  test.describe('with no JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('AC9 a row goes to its section', async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      for (const [text, id] of ROWS) {
        await open(page, ROUTE_SLUGS.full);
        await contents(page).getByRole('link', { name: text, exact: true }).click();
        await expect(page).toHaveURL(`${urlOf(ROUTE_SLUGS.full)}#${id}`);
        await expect(page.locator(`#${id}`).getByRole('heading', { level: 2 })).toBeInViewport({
          ratio: 1,
        });
      }
    });
  });

  for (const [what, slug, ids] of [
    ['every block', ROUTE_SLUGS.full, ROWS.map(([, id]) => id)],
    ['no stop and no airport', ROUTE_SLUGS.includedOnly, ['prices', 'included', 'more']],
    ['an airport with no pickup text', ROUTE_SLUGS.eightDigits, ['prices', 'included', 'more']],
    ['twenty stops', ROUTE_SLUGS.longNames, ['prices', 'stops']],
    ['its prices only', ROUTE_SLUGS.sparse, ['prices']],
  ] as const) {
    test(`AC10 the rows are the sections of the page, on a route with ${what}`, async ({
      page,
    }) => {
      await page.setViewportSize(DESKTOP);
      await open(page, slug);

      expect(await sectionIds(page)).toEqual(ids);
      expect(await hrefsOf(contents(page).getByRole('link'))).toEqual(ids.map((id) => `#${id}`));
    });
  }

  test('AC10 with no stop and no airport, the list has Prices, What’s included and More routes', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, ROUTE_SLUGS.includedOnly);

    await expect(contents(page).getByRole('link')).toHaveText([
      'Prices',
      "What's included",
      'More routes',
    ]);
  });

  test('AC10 below 900 px there is no list, for screen readers too', async ({ page }) => {
    for (const slug of [ROUTE_SLUGS.full, ROUTE_SLUGS.sparse]) {
      for (const width of [390, 600, 899]) {
        await page.setViewportSize({ width, height: 844 });
        await open(page, slug);
        await expect(sentence(page)).toBeVisible();
        await expect(contents(page), `${slug} at ${width} px`).toHaveCount(0);
        await expect(page.getByText('On this page', { exact: true })).toBeHidden();
      }
      await page.setViewportSize({ width: 900, height: 844 });
      await expect(contents(page), `${slug} at 900 px`).toBeVisible();
    }
  });

  for (const viewport of [PHONE, DESKTOP]) {
    test(`AC11 at ${viewport.width} px, the summary sentence in the lead style, then the intro, in lines of 68ch at most`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page, ROUTE_SLUGS.full);

      const intro = page.getByRole('main').getByText(INTRO, { exact: true });
      await expect(sentence(page).locator('xpath=following-sibling::p')).toHaveText([INTRO]);
      expect(await typeOf(sentence(page))).toBe('18px 400 29px');
      expect(await typeOf(intro)).toBe('16px 400 26px');
      const [sentenceBox, introBox] = await Promise.all([sentence(page), intro].map(boxOf));
      expect(introBox!.y - (sentenceBox!.y + sentenceBox!.height)).toBeCloseTo(16, 0);

      const widest = await intro.evaluate((element) => {
        const probe = element.appendChild(document.createElement('span'));
        probe.style.cssText = 'display: block; width: 68ch';
        const { width } = getComputedStyle(probe);
        probe.remove();
        return Number.parseFloat(width);
      });
      expect(sentenceBox!.width).toBeLessThanOrEqual(widest + 0.5);
      expect(introBox!.width).toBeLessThanOrEqual(widest + 0.5);
    });
  }

  test('AC11 with an empty intro, there is the summary sentence only', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, ROUTE_SLUGS.sparse);

    await expect(sentence(page)).toBeVisible();
    await expect(sentence(page).locator('xpath=../p')).toHaveCount(1);
  });

  test('AC11 the summary stands 24 px under the plate of the name, and 64 px from 900 px', async ({
    page,
  }) => {
    await open(page, ROUTE_SLUGS.full);
    for (const [width, space] of [
      [390, 24],
      [899, 24],
      [900, 64],
      [1440, 64],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      expect(await spaceUnderPlate(page), `at ${width} px`).toBe(space);
    }
  });

  test('AC9 at 900 px, the introduction and the list stand side by side in the six languages', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 900, height: 900 });
    for (const locale of ['en', 'vi', 'fr', 'ja', 'ko', 'zh']) {
      await open(page, ROUTE_SLUGS.full, locale);
      const list = page.getByRole('main').getByRole('navigation');
      expect(await hrefsOf(list.getByRole('link')), locale).toEqual(ROWS.map(([, id]) => `#${id}`));
      const [listBox, textBox] = await Promise.all(
        [list, list.locator('xpath=preceding-sibling::*[1]')].map(boxOf),
      );
      expect(listBox!.x - (textBox!.x + textBox!.width), locale).toBeCloseTo(64, 0);
      expect(await sidewaysScroll(page), locale).toBe(0);
    }
  });
});
