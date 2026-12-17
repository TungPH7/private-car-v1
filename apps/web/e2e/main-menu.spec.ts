import { expect, type Page } from '@playwright/test';

import { test } from './support/fixtures';

// Epic PCAR-52 (Story PCAR-75). The main menu and the column "Popular routes" of every page (USR-HOME01.3,
// USR-HOME01.16, USR-HOME01.30): "Routes", in the language of the page, linked to /{locale}/routes, in the header from
// 900 px and in the mobile menu under it, with aria-current="page" on the route list and on the page of each route; the
// footer lists the first five visible routes of the language, in the order of the admin, as "{from} to {to}" (SEO
// section of the SPEC, USR-HOME01); every one of these links answers 200 (AC15). The footer with no visible route in
// the language (AC14) runs on a stub api, in route-list.spec.ts.
//
// The tests are tagged @local: they need an api with the data of the dev profile (PCAR-61), which the apps this machine
// starts have.

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

/** --tap-min of tokens.css: the smallest touch target NFR25 of PCAR-8 allows on mobile. */
const TAP_MIN = 44;

/** A page of the route list, and the page of a route of the seed. */
const ROUTE_LIST = '/en/routes';
const ROUTE_PAGE = '/en/routes/hue-to-hoi-an';

/** The text of "Routes", the name of the main menu, and the pattern of a link of "Popular routes", per language. */
const COPY = {
  en: { routes: 'Routes', main: 'Main', popular: 'Popular routes', link: '{from} to {to}' },
  vi: { routes: 'Tuyến xe', main: 'Menu chính', popular: 'Tuyến phổ biến', link: '{from} đi {to}' },
  fr: {
    routes: 'Trajets',
    main: 'Menu principal',
    popular: 'Trajets populaires',
    link: '{from} à {to}',
  },
  ko: { routes: '노선', main: '주 메뉴', popular: '인기 노선', link: '{from}에서 {to}' },
  ja: { routes: 'ルート', main: 'メインメニュー', popular: '人気のルート', link: '{from}から{to}' },
  zh: { routes: '线路', main: '主菜单', popular: '热门线路', link: '{from}到{to}' },
} as const;

type CopyLocale = keyof typeof COPY;
const LOCALES = Object.keys(COPY) as CopyLocale[];

function mainMenu(page: Page, locale: CopyLocale = 'en') {
  return page.getByRole('banner').getByRole('navigation', { name: COPY[locale].main });
}

function popularRoutes(page: Page, locale: CopyLocale = 'en') {
  return page.getByRole('contentinfo').getByRole('navigation', { name: COPY[locale].popular });
}

/** Waits for hydration: the theme switch of the footer marks its current choice once React has run. */
async function waitForHydration(page: Page) {
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout: 30_000,
  });
}

/**
 * The first five cards of the route list of a language, in the order of the admin, written as the links of "Popular
 * routes" write them: the card says "{from} → {to}".
 */
async function expectedPopularRoutes(page: Page, locale: CopyLocale): Promise<string[]> {
  await page.goto(`/${locale}/routes`);
  const names = await page
    .getByRole('main')
    .locator('.ld-route-card')
    .getByRole('heading', { level: 2 })
    .allInnerTexts();
  return names.slice(0, 5).map((name) => {
    const [from = '', to = ''] = name.split(' → ');
    return COPY[locale].link.replace('{from}', from).replace('{to}', to);
  });
}

test.describe('AC15 the main menu and Popular routes on the seed @local', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const locale of LOCALES) {
    test(`AC15 /${locale} from 900 px has "Routes" in the main menu of the header, in the language of the page`, async ({
      page,
    }) => {
      await page.setViewportSize(DESKTOP);
      await page.goto(`/${locale}`);

      const links = mainMenu(page, locale).getByRole('link');
      await expect(links).toHaveText([COPY[locale].routes]);
      await expect(links.first()).toBeVisible();
      await expect(links.first()).toHaveAttribute('href', `/${locale}/routes`);
      await expect(links.first()).not.toHaveAttribute('aria-current');
    });
  }

  test('AC15 "Routes" of the header has a touch target 44 px high, on the line of the wordmark', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/en');

    const routes = mainMenu(page).getByRole('link', { name: 'Routes' });
    const box = (await routes.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(TAP_MIN);
    const wordmark = (await page
      .getByRole('banner')
      .getByRole('link', { name: 'Lantern Drivers' })
      .boundingBox())!;
    expect(box.x).toBeGreaterThan(wordmark.x + wordmark.width);
    expect(Math.abs(box.y + box.height / 2 - (wordmark.y + wordmark.height / 2))).toBeLessThan(2);
  });

  for (const path of [ROUTE_LIST, ROUTE_PAGE]) {
    test(`AC15 "Routes" of the header has aria-current="page" on ${path}`, async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await page.goto(path);

      await expect(mainMenu(page).getByRole('link', { name: 'Routes' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });
  }

  test('AC15 under 900 px the header shows no main menu, and the mobile menu holds "Routes" before the languages', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/en');
    await waitForHydration(page);

    await expect(mainMenu(page)).toBeHidden();
    await page.getByRole('banner').getByRole('button', { name: 'Open menu' }).click();
    const dialog = page.getByRole('dialog', { name: 'Menu' });
    const routes = dialog.getByRole('navigation', { name: 'Main' }).getByRole('link');
    await expect(routes).toHaveText(['Routes']);
    await expect(routes).toHaveAttribute('href', '/en/routes');
    // A row of --control-lg, a touch target of more than 44 px (NFR25 of PCAR-8).
    expect((await routes.boundingBox())!.height).toBeGreaterThanOrEqual(56);
    // Tab from "Close menu", where the focus is when the menu opens, goes to "Routes".
    await expect(dialog.getByRole('button', { name: 'Close menu' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(routes).toBeFocused();
  });

  test('AC15 "Routes" of the mobile menu opens the route list, with the menu closed and "Routes" marked current', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/vi');
    await waitForHydration(page);

    await page.getByRole('banner').getByRole('button', { name: 'Mở menu' }).click();
    await page
      .getByRole('dialog', { name: 'Menu của trang' })
      .getByRole('link', { name: 'Tuyến xe' })
      .click();

    await expect(page).toHaveURL(/\/vi\/routes$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await waitForHydration(page);
    await page.getByRole('banner').getByRole('button', { name: 'Mở menu' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Menu của trang' }).getByRole('link', { name: 'Tuyến xe' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  for (const locale of ['en', 'vi'] as const) {
    test(`AC15 the footer of /${locale} lists the first five routes of the route list, in the order of the admin`, async ({
      page,
    }) => {
      const expected = await expectedPopularRoutes(page, locale);
      expect(expected).toHaveLength(5);

      await page.goto(`/${locale}`);

      const column = popularRoutes(page, locale);
      await expect(column.getByText(COPY[locale].popular, { exact: true })).toBeVisible();
      await expect(column.getByRole('link')).toHaveText(expected);
    });
  }

  test('AC15 the footer of /en links each popular route to its page, the first one "Da Nang to Hoi An"', async ({
    page,
  }) => {
    await page.goto('/en');

    const links = popularRoutes(page).getByRole('link');
    await expect(links.first()).toHaveText('Da Nang to Hoi An');
    const hrefs = await links.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href') ?? ''),
    );
    for (const href of hrefs) expect(href).toMatch(/^\/en\/routes\/[a-z0-9-]+$/);
  });

  test('AC15 at 390 px each link of Popular routes is a touch target of 44 px, apart from its neighbours', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/en');

    const boxes = await popularRoutes(page)
      .getByRole('link')
      .evaluateAll((links) =>
        links.map((link) => link.getBoundingClientRect().toJSON() as DOMRect),
      );
    expect(boxes.length).toBeGreaterThan(0);
    for (const [index, box] of boxes.entries()) {
      expect(box.height).toBeGreaterThanOrEqual(TAP_MIN);
      const next = boxes[index + 1];
      if (next) expect(next.top).toBeGreaterThanOrEqual(box.bottom - 0.5);
    }
  });

  for (const path of ['/en', '/vi', ROUTE_LIST, ROUTE_PAGE]) {
    test(`AC15 on ${path}, every link of the main menu and of Popular routes answers 200`, async ({
      page,
      request,
    }) => {
      await page.goto(path);
      const locale = (path.split('/')[1] ?? 'en') as CopyLocale;

      const hrefs = [
        ...(await mainMenu(page, locale)
          .getByRole('link')
          .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))),
        ...(await popularRoutes(page, locale)
          .getByRole('link')
          .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))),
      ];

      expect(hrefs.length).toBeGreaterThan(1);
      for (const href of new Set(hrefs)) {
        const response = await request.get(href, { maxRedirects: 0 });
        expect(response.status(), href).toBe(200);
      }
    });
  }
});
