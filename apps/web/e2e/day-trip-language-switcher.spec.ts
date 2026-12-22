import { expect, type Locator, type Page } from '@playwright/test';

import { collectErrors } from './support/engines';
import { test } from './support/fixtures';

// Epic PCAR-104 (Story PCAR-116). The language switcher on the page of a tour (USR-TRIP02.1, AC8): each language with a
// published translation of the tour links to the page of the same tour by its slug in that language; any other language
// links to its list of day trips instead of a 404. In the header from 900 px and in the mobile menu under it, in the
// HTML of the server, and after a client navigation from the list of day trips to a tour.
//
// The seed of the dev profile (PCAR-110) has My Son with a draft in vi, published in the five other languages, and Hue
// City Tour – 3 Sites in the six languages, with a slug of its own in vi. These tests need an api with that seed, which
// the apps this machine starts have: they are tagged @local.

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };

const MY_SON = '/en/day-trips/hoi-an-my-son-tour';
const HUE_CITY_TOUR = '/en/day-trips/hue-city-tour-3-sites';

/** Where each row of the switcher links to from the `en` page of My Son. */
const MY_SON_ROWS = [
  '/en/day-trips/hoi-an-my-son-tour',
  '/vi/day-trips',
  '/ko/day-trips/hoi-an-my-son-tour',
  '/zh/day-trips/hoi-an-my-son-tour',
  '/ja/day-trips/hoi-an-my-son-tour',
  '/fr/day-trips/hoi-an-my-son-tour',
];

/** Opens a page and waits for hydration: a button does nothing before React has attached its handler. */
async function openPage(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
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
  return page.getByRole('dialog', { name: 'Menu' }).getByRole('list', { name: 'Language' });
}

async function hrefsOf(list: Locator): Promise<(string | null)[]> {
  return list
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
}

test.describe('the language switcher on the page of a tour @local', () => {
  test('AC8 in the header, 한국어 goes to the ko page of the tour, by its Korean slug', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const errors = collectErrors(page);
    await openPage(page, MY_SON);

    const list = await openHeaderList(page);
    expect(await hrefsOf(list)).toEqual(MY_SON_ROWS);
    await list.getByRole('link', { name: /한국어/ }).click();

    await expect(page).toHaveURL(/\/ko\/day-trips\/hoi-an-my-son-tour$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('AC8 in the header, Tiếng Việt goes to the vi list of day trips, since the tour has no vi page', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, MY_SON);

    await (await openHeaderList(page)).getByRole('link', { name: /Tiếng Việt/ }).click();

    await expect(page).toHaveURL(/\/vi\/day-trips$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Tour riêng trong ngày ở miền Trung Việt Nam',
    );
  });

  test('AC8 in the header, a language with a slug of its own goes to the page of the tour by that slug', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, HUE_CITY_TOUR);

    await (await openHeaderList(page)).getByRole('link', { name: /Tiếng Việt/ }).click();

    await expect(page).toHaveURL(/\/vi\/day-trips\/hue-city-tour-3-diem$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Huế City Tour – 3 Điểm');
  });

  test('AC8 in the mobile menu, 한국어 goes to the ko page of the tour and Tiếng Việt to the vi list of day trips', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await openPage(page, MY_SON);

    const list = await openMenuList(page);
    expect(await hrefsOf(list)).toEqual(MY_SON_ROWS);
    await list.getByRole('link', { name: /한국어/ }).click();
    await expect(page).toHaveURL(/\/ko\/day-trips\/hoi-an-my-son-tour$/);

    await openPage(page, MY_SON);
    await (await openMenuList(page)).getByRole('link', { name: /Tiếng Việt/ }).click();
    await expect(page).toHaveURL(/\/vi\/day-trips$/);
  });

  test('AC8 has the links of the tour page in the HTML of the server, with the hreflang of each language', async ({
    request,
  }) => {
    const html = await (await request.get(MY_SON)).text();

    for (const [href, hreflang] of [
      ['/ko/day-trips/hoi-an-my-son-tour', 'ko'],
      ['/vi/day-trips', 'vi'],
      ['/zh/day-trips/hoi-an-my-son-tour', 'zh-Hans'],
    ] as const) {
      expect(html).toMatch(
        new RegExp(`<a [^>]*href="${href}"[^>]*hrefLang="${hreflang}"[^>]*lang="${hreflang}"`, 'i'),
      );
    }
    expect(html).not.toContain('href="/vi/day-trips/hoi-an-my-son-tour"');
  });

  test('AC8 after a client navigation from the list of day trips to a tour, links the rows to that tour', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, '/en/day-trips');

    await page
      .getByRole('main')
      .getByRole('link', { name: 'My Son Sanctuary Tour from Hoi An' })
      .click();
    await expect(page).toHaveURL(new RegExp(`${MY_SON}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'My Son Sanctuary Tour from Hoi An',
    );

    expect(await hrefsOf(await openHeaderList(page))).toEqual(MY_SON_ROWS);
  });
});
