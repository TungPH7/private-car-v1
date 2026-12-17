import { expect, type Locator, type Page } from '@playwright/test';

import { collectErrors } from './support/engines';
import { test } from './support/fixtures';

// Epic PCAR-52 (Story PCAR-74). The language switcher on the page of a route (USR-ROUT02.1, AC28): each language with a
// published translation of the route links to the page of the same route by its slug in that language; any other
// language links to its route list instead of a 404. In the header from 900 px and in the mobile menu under it, in the
// HTML of the server, and after a client navigation from the route list to a route.
//
// The seed of the dev profile (PCAR-61) has Hoi An → Hue published in en, ko and fr only (zh is a draft), and Da Nang →
// Hoi An in the six languages, with a slug of its own in vi and fr. These tests need an api with that seed, which the
// apps this machine starts have: they are tagged @local.

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };

/** The names of the languages as the rows show them, by their URL prefix. */
const LANGUAGE_NAMES = {
  en: 'English',
  vi: 'Tiếng Việt',
  ko: '한국어',
  zh: '简体中文',
  ja: '日本語',
  fr: 'Français',
} as const;

/** Where each row of the switcher links to from the `en` page of Hoi An → Hue. */
const HOI_AN_TO_HUE_ROWS = [
  '/en/routes/hoi-an-to-hue',
  '/vi/routes',
  '/ko/routes/hoi-an-to-hue',
  '/zh/routes',
  '/ja/routes',
  '/fr/routes/hoi-an-a-hue',
];

/** Opens a page and waits for hydration: a button does nothing before React has attached its handler. */
async function openPage(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await waitForHydration(page);
}

async function waitForHydration(page: Page) {
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout: 30_000,
  });
}

/** Opens the language switcher of the header, at 900 px and wider, and gives its list. */
async function openHeaderList(page: Page): Promise<Locator> {
  const button = page.getByRole('banner').getByRole('button', { name: 'Language: English' });
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  const listId = await button.getAttribute('aria-controls');
  return page.locator(`[id="${listId ?? ''}"]`);
}

/** Opens the mobile menu, under 900 px, and gives its list of languages. */
async function openMenuList(page: Page): Promise<Locator> {
  await page.getByRole('banner').getByRole('button', { name: 'Open menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu).toBeVisible();
  return menu.getByRole('list', { name: 'Language' });
}

async function hrefsOf(list: Locator): Promise<(string | null)[]> {
  return list
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
}

async function choose(list: Locator, locale: keyof typeof LANGUAGE_NAMES) {
  await list.getByRole('link', { name: new RegExp(LANGUAGE_NAMES[locale]) }).click();
}

test.describe('the language switcher on the page of a route @local', () => {
  test('AC28 in the header, 한국어 goes to the ko page of the route, by its Korean slug', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const errors = collectErrors(page);
    await openPage(page, '/en/routes/hoi-an-to-hue');

    const list = await openHeaderList(page);
    expect(await hrefsOf(list)).toEqual(HOI_AN_TO_HUE_ROWS);
    await choose(list, 'ko');

    await expect(page).toHaveURL(/\/ko\/routes\/hoi-an-to-hue$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('AC28 in the header, Tiếng Việt goes to the vi route list, since the route has no vi page', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, '/en/routes/hoi-an-to-hue');

    await choose(await openHeaderList(page), 'vi');

    await expect(page).toHaveURL(/\/vi\/routes$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Tuyến xe riêng');
  });

  test('AC28 in the header, a language with a slug of its own goes to the page of the route by that slug', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, '/en/routes/da-nang-to-hoi-an');

    await choose(await openHeaderList(page), 'vi');

    await expect(page).toHaveURL(/\/vi\/routes\/da-nang-di-hoi-an$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  });

  test('AC28 in the mobile menu, 한국어 goes to the ko page of the route and Tiếng Việt to the vi route list', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await openPage(page, '/en/routes/hoi-an-to-hue');

    const list = await openMenuList(page);
    expect(await hrefsOf(list)).toEqual(HOI_AN_TO_HUE_ROWS);
    await choose(list, 'ko');
    await expect(page).toHaveURL(/\/ko\/routes\/hoi-an-to-hue$/);

    await openPage(page, '/en/routes/hoi-an-to-hue');
    await choose(await openMenuList(page), 'vi');
    await expect(page).toHaveURL(/\/vi\/routes$/);
  });

  test('AC28 has the links of the route page in the HTML of the server, with the hreflang of each language', async ({
    request,
  }) => {
    const html = await (await request.get('/en/routes/hoi-an-to-hue')).text();

    for (const [href, hreflang] of [
      ['/ko/routes/hoi-an-to-hue', 'ko'],
      ['/vi/routes', 'vi'],
      ['/zh/routes', 'zh-Hans'],
      ['/fr/routes/hoi-an-a-hue', 'fr'],
    ] as const) {
      expect(html).toMatch(
        new RegExp(`<a [^>]*href="${href}"[^>]*hrefLang="${hreflang}"[^>]*lang="${hreflang}"`, 'i'),
      );
    }
    expect(html).not.toContain('href="/vi/routes/hoi-an-to-hue"');
  });

  test('AC28 after a client navigation from the route list to a route, links the rows to that route', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, '/en/routes');

    await page.getByRole('link', { name: 'Hoi An → Hue' }).click();
    await expect(page).toHaveURL(/\/en\/routes\/hoi-an-to-hue$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    expect(await hrefsOf(await openHeaderList(page))).toEqual(HOI_AN_TO_HUE_ROWS);
  });
});
