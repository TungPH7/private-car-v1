import { expect, type Page } from '@playwright/test';

import { test } from './support/fixtures';
import { expectHeaderInsideGlass, openMenuName } from './support/header-fit';
import { cutTexts, smallTargets } from './support/page-checks';

// Epic PCAR-52 (Story PCAR-75). The main menu and the column "Popular routes" of every page (USR-HOME01.3,
// USR-HOME01.16, USR-HOME01.30): "Routes", in the language of the page, linked to /{locale}/routes, in the header from
// 900 px and in the mobile menu under it, with aria-current="page" on the route list and on the page of each route; the
// footer lists the first five visible routes of the language, in the order of the admin, as "{from} to {to}" (SEO
// section of the SPEC, USR-HOME01); every one of these links answers 200 (AC15). The footer with no visible route in
// the language (AC14) runs on a stub api, in route-list.spec.ts.
//
// Epic PCAR-104 (Story PCAR-116) adds, in the same way, "Day trips" right after "Routes", linked to /{locale}/day-trips
// and current on the list of day trips and on the page of each tour, and the column "Popular day trips" (USR-HOME01.31):
// the first five visible tours of the language, by name (AC3 of PCAR-104). The hourly car hire, where "Day trips" is
// current too, is checked by hourly-car-hire.spec.ts. The footer with no visible tour in the language (AC2 of PCAR-104)
// is in day-trips-seo.spec.ts.
//
// Epic PCAR-154 (Story PCAR-181) adds "Cars" and "Drivers" after "Day trips", and in the column "Help" of the footer right
// after "About us", linked to /{locale}/cars and /{locale}/drivers. From 900 px the bar holds its four items on one line
// in every language, with "Chat with us" as an icon only up to 1199 px (USR-HOME01.6; AC9 and AC18 of PCAR-154).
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

/** The list of day trips, and the page of a tour of the seed. */
const TOUR_LIST = '/en/day-trips';
const TOUR_PAGE = '/en/day-trips/hue-city-tour-3-sites';

/** The texts of the main menu and of the two columns, with the pattern of a link of "Popular routes", per language. */
const COPY = {
  en: {
    routes: 'Routes',
    main: 'Main',
    popular: 'Popular routes',
    link: '{from} to {to}',
    dayTrips: 'Day trips',
    cars: 'Cars',
    drivers: 'Drivers',
    popularDayTrips: 'Popular day trips',
  },
  vi: {
    routes: 'Tuyến xe',
    main: 'Menu chính',
    popular: 'Tuyến phổ biến',
    link: '{from} đi {to}',
    dayTrips: 'Tour trong ngày',
    cars: 'Đội xe',
    drivers: 'Tài xế',
    popularDayTrips: 'Tour phổ biến',
  },
  fr: {
    routes: 'Trajets',
    main: 'Menu principal',
    popular: 'Trajets populaires',
    link: '{from} à {to}',
    dayTrips: "Excursions d'une journée",
    cars: 'Voitures',
    drivers: 'Chauffeurs',
    popularDayTrips: 'Excursions populaires',
  },
  ko: {
    routes: '노선',
    main: '주 메뉴',
    popular: '인기 노선',
    link: '{from}에서 {to}',
    dayTrips: '당일 투어',
    cars: '차량',
    drivers: '기사',
    popularDayTrips: '인기 당일 투어',
  },
  ja: {
    routes: 'ルート',
    main: 'メインメニュー',
    popular: '人気のルート',
    link: '{from}から{to}',
    dayTrips: '日帰りツアー',
    cars: '車両',
    drivers: 'ドライバー',
    popularDayTrips: '人気の日帰りツアー',
  },
  zh: {
    routes: '线路',
    main: '主菜单',
    popular: '热门线路',
    link: '{from}到{to}',
    dayTrips: '一日游',
    cars: '车型',
    drivers: '司机',
    popularDayTrips: '热门一日游',
  },
} as const;

type CopyLocale = keyof typeof COPY;
const LOCALES = Object.keys(COPY) as CopyLocale[];

/** The pages of the four items of the main menu, in their order, without the prefix of the language. */
const MENU_PATHS = ['/routes', '/day-trips', '/cars', '/drivers'] as const;

/** The names of the four items of the main menu, in their order. */
const itemsOf = (locale: CopyLocale) => {
  const { routes, dayTrips, cars, drivers } = COPY[locale];
  return [routes, dayTrips, cars, drivers];
};

function mainMenu(page: Page, locale: CopyLocale = 'en') {
  return page.getByRole('banner').getByRole('navigation', { name: COPY[locale].main });
}

function popularRoutes(page: Page, locale: CopyLocale = 'en') {
  return page.getByRole('contentinfo').getByRole('navigation', { name: COPY[locale].popular });
}

function popularDayTrips(page: Page, locale: CopyLocale = 'en') {
  return page
    .getByRole('contentinfo')
    .getByRole('navigation', { name: COPY[locale].popularDayTrips });
}

/** Checks that no visible link or button of the header lies over its neighbour. */
async function expectNoOverlap(page: Page) {
  const banner = page.getByRole('banner');
  const controls = await banner.getByRole('link').or(banner.getByRole('button')).all();
  const boxes = await Promise.all(controls.map((control) => control.boundingBox()));
  const inOrder = boxes.filter((box) => box !== null).sort((a, b) => a.x - b.x);
  for (const [index, box] of inOrder.entries()) {
    const next = inOrder[index + 1];
    if (next) expect(next.x).toBeGreaterThanOrEqual(box.x + box.width);
  }
}

/** Checks that the name of each tour of "Popular day trips" takes two lines at most. */
async function expectTwoLinesAtMost(page: Page) {
  const lines = await popularDayTrips(page)
    .getByRole('link')
    .locator('span')
    .evaluateAll((names) =>
      names.map(
        (name) =>
          name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight),
      ),
    );
  expect(lines).toHaveLength(5);
  for (const count of lines) expect(Math.round(count)).toBeLessThanOrEqual(2);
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
    test(`AC15 /${locale} from 900 px has "Routes", "Day trips" (AC3 of PCAR-104), "Cars" and "Drivers" (AC9 of PCAR-154) in the main menu of the header, in the language of the page`, async ({
      page,
    }) => {
      await page.setViewportSize(DESKTOP);
      await page.goto(`/${locale}`);

      const links = mainMenu(page, locale).getByRole('link');
      await expect(links).toHaveText(itemsOf(locale));
      for (const [index, path] of MENU_PATHS.entries()) {
        await expect(links.nth(index)).toBeVisible();
        await expect(links.nth(index)).toHaveAttribute('href', `/${locale}${path}`);
        await expect(links.nth(index)).not.toHaveAttribute('aria-current');
      }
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

  test('AC15 under 900 px the header shows no main menu, and the mobile menu holds "Routes", "Day trips" (AC3 of PCAR-104), "Cars" and "Drivers" (AC9 of PCAR-154), before the languages', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/en');
    await waitForHydration(page);

    await expect(mainMenu(page)).toBeHidden();
    await page.getByRole('banner').getByRole('button', { name: 'Open menu' }).click();
    const dialog = page.getByRole('dialog', { name: 'Menu' });
    const links = dialog.getByRole('navigation', { name: 'Main' }).getByRole('link');
    await expect(links).toHaveText(itemsOf('en'));
    for (const [index, path] of MENU_PATHS.entries()) {
      await expect(links.nth(index)).toHaveAttribute('href', `/en${path}`);
    }
    // Tab from "Close menu", where the focus is when the menu opens, goes through the items in their order.
    await expect(dialog.getByRole('button', { name: 'Close menu' })).toBeFocused();
    for (const link of await links.all()) {
      // A row of --control-lg, a touch target of more than 44 px (NFR25 of PCAR-8), to the pixel: the row of a panel that
      // still moves in may measure a float a hair under 56.
      expect(Math.round((await link.boundingBox())!.height)).toBeGreaterThanOrEqual(56);
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
    }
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

  for (const path of ['/en', '/vi', ROUTE_LIST, ROUTE_PAGE, TOUR_LIST, TOUR_PAGE]) {
    test(`AC15 on ${path}, every link of the main menu, of Popular routes and of Popular day trips (AC3 of PCAR-104) answers 200`, async ({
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
        ...(await popularDayTrips(page, locale)
          .getByRole('link')
          .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))),
      ];

      expect(hrefs).toHaveLength(14);
      for (const href of new Set(hrefs)) {
        const response = await request.get(href, { maxRedirects: 0 });
        expect(response.status(), href).toBe(200);
      }
    });
  }
});

test.describe('AC3 "Day trips" of the main menu and Popular day trips on the seed @local', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const path of [TOUR_LIST, TOUR_PAGE]) {
    test(`AC3 on ${path}, "Day trips" has aria-current="page" in the header and in the mobile menu, "Routes" has not`, async ({
      page,
    }) => {
      await page.setViewportSize(DESKTOP);
      await page.goto(path);
      const inBar = mainMenu(page);
      await expect(inBar.getByRole('link', { name: 'Day trips' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      await expect(inBar.getByRole('link', { name: 'Routes' })).not.toHaveAttribute('aria-current');

      await page.setViewportSize(PHONE);
      await waitForHydration(page);
      await page.getByRole('banner').getByRole('button', { name: 'Open menu' }).click();
      const inMenu = page.getByRole('dialog', { name: 'Menu' });
      await expect(inMenu.getByRole('link', { name: 'Day trips' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      await expect(inMenu.getByRole('link', { name: 'Routes' })).not.toHaveAttribute(
        'aria-current',
      );
    });
  }

  test('AC3 "Day trips" of the mobile menu opens the list of day trips, with the menu closed', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/vi');
    await waitForHydration(page);

    await page.getByRole('banner').getByRole('button', { name: 'Mở menu' }).click();
    await page
      .getByRole('dialog', { name: 'Menu của trang' })
      .getByRole('link', { name: 'Tour trong ngày' })
      .click();

    await expect(page).toHaveURL(/\/vi\/day-trips$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  for (const locale of LOCALES) {
    test(`AC3 the footer of /${locale} lists the first five tours of the list of day trips, by name, in the order of the admin`, async ({
      page,
    }) => {
      await page.goto(`/${locale}/day-trips`);
      const names = await page
        .getByRole('main')
        .locator('.ld-route-card')
        .getByRole('heading', { level: 2 })
        .allInnerTexts();
      expect(names.length).toBeGreaterThan(5);

      await page.goto(`/${locale}`);

      const column = popularDayTrips(page, locale);
      await expect(column.getByText(COPY[locale].popularDayTrips, { exact: true })).toBeVisible();
      await expect(column.getByRole('link')).toHaveText(names.slice(0, 5));
      for (const link of await column.getByRole('link').all()) {
        await expect(link).toHaveAttribute('href', new RegExp(`^/${locale}/day-trips/[a-z0-9-]+$`));
      }
    });
  }

  for (const width of [1440, 900]) {
    test(`AC3 at ${width} px, Popular day trips is the third of five columns, after Popular routes, each name on two lines at most`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/en');

      const routes = (await popularRoutes(page).boundingBox())!;
      const dayTrips = (await popularDayTrips(page).boundingBox())!;
      expect(Math.abs(dayTrips.y - routes.y)).toBeLessThan(1);
      expect(dayTrips.x).toBeGreaterThan(routes.x + routes.width);
      expect(Math.abs(dayTrips.width - routes.width)).toBeLessThan(1);
      // The places of the last two columns stay empty.
      expect(dayTrips.x + dayTrips.width).toBeLessThan(width * 0.65);
      await expectTwoLinesAtMost(page);
    });
  }

  for (const width of [390, 320]) {
    test(`AC3 at ${width} px, Popular day trips is on the right of Popular routes, with touch targets of 44 px and no sideways scroll`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/en');

      const routes = (await popularRoutes(page).boundingBox())!;
      const dayTrips = (await popularDayTrips(page).boundingBox())!;
      expect(Math.abs(dayTrips.y - routes.y)).toBeLessThan(1);
      expect(dayTrips.x).toBeGreaterThan(routes.x + routes.width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await expectTwoLinesAtMost(page);
      const boxes = await popularDayTrips(page)
        .getByRole('link')
        .evaluateAll((links) =>
          links.map((link) => link.getBoundingClientRect().toJSON() as DOMRect),
        );
      for (const [index, box] of boxes.entries()) {
        expect(box.height).toBeGreaterThanOrEqual(TAP_MIN);
        const next = boxes[index + 1];
        if (next) expect(next.top).toBeGreaterThanOrEqual(box.bottom - 0.5);
      }
    });
  }
});

test.describe('AC9 "Cars" and "Drivers" of PCAR-154 in the main menu and in Help on the seed @local', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const locale of LOCALES) {
    test(`AC9 /${locale} has "Cars" and "Drivers" in the main menu, in the mobile menu and in the footer, in the HTML of the server`, async ({
      page,
      request,
    }) => {
      const html = await (await request.get(`/${locale}`)).text();
      for (const path of ['/cars', '/drivers']) {
        expect(html.split(`href="/${locale}${path}"`), path).toHaveLength(4);
      }

      await page.setViewportSize(PHONE);
      await page.goto(`/${locale}`);
      await waitForHydration(page);
      const footer = page.getByRole('contentinfo');
      for (const [path, name] of [
        ['/cars', COPY[locale].cars],
        ['/drivers', COPY[locale].drivers],
      ] as const) {
        await expect(footer.getByRole('link', { name, exact: true })).toHaveAttribute(
          'href',
          `/${locale}${path}`,
        );
      }
      await page
        .getByRole('banner')
        .getByRole('button', { name: openMenuName(locale) })
        .click();
      await expect(
        page
          .getByRole('dialog')
          .getByRole('navigation', { name: COPY[locale].main })
          .getByRole('link'),
      ).toHaveText(itemsOf(locale));
    });

    // 883 px is a window of 900 px whose scrollbar takes 17 px, where French has the least room; 1183 px the same at
    // 1200 px, where "Chat with us" has its text.
    for (const { width, scrollbar } of [
      { width: 900, scrollbar: 17 },
      { width: 900, scrollbar: 0 },
      { width: 1199, scrollbar: 0 },
      { width: 1200, scrollbar: 17 },
      { width: 1200, scrollbar: 0 },
    ]) {
      test(`AC9 at ${width - scrollbar} px in ${locale}, the bar holds the brand name in full, the four items and the buttons on one line, none cut`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${locale}`);
        // Before it hydrates, "Chat with us" is a link, which its button then takes the place of.
        await waitForHydration(page);
        // Chrome draws no scrollbar when a test runs it: the page gives up its room instead.
        await page.evaluate((room) => {
          document.documentElement.style.paddingRight = `${room}px`;
        }, scrollbar);

        // "Chat with us" shows with the channels of the seed: the bar at its fullest. Its text shows from 1200 px.
        const chat = page.getByRole('banner').locator('.ld-btn--primary:visible');
        await expect(chat).toHaveCount(1);
        await expect(chat).toHaveAttribute('aria-label', /.+/);
        await expect(chat.locator('span')).toBeVisible({ visible: width >= 1200 });
        if (width < 1200) {
          await expect(chat).toHaveCSS('width', '40px');
          await expect(chat).toHaveCSS('height', '40px');
        }

        const links = mainMenu(page, locale).getByRole('link');
        await expect(links).toHaveText(itemsOf(locale));
        await expectHeaderInsideGlass(page, locale);
        const boxes = await links.evaluateAll((elements) =>
          elements.map((element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return {
              top: element.getBoundingClientRect().top,
              height: element.getBoundingClientRect().height,
              lines: range.getClientRects().length,
              cut: element.scrollWidth > element.clientWidth,
            };
          }),
        );
        for (const box of boxes) {
          expect(box).toEqual({ top: boxes[0]?.top, height: TAP_MIN, lines: 1, cut: false });
        }
        const wordmark = page.getByRole('banner').getByRole('link', { name: 'Lantern Drivers' });
        expect(await wordmark.evaluate((link) => link.scrollWidth > link.clientWidth)).toBe(false);
        await expectNoOverlap(page);
      });
    }

    test(`AC18 at 390 px in ${locale}, the header, the open mobile menu and the footer do not scroll sideways, cut no text and have touch targets of 44 px`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE);
      await page.goto(`/${locale}/cars`);
      await waitForHydration(page);

      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);
      expect(await cutTexts(page, 'header')).toEqual([]);
      expect(await cutTexts(page, 'footer')).toEqual([]);
      expect(await smallTargets(page)).toEqual([]);

      // The language list of the header, open, then closed again.
      await page
        .getByRole('banner')
        .locator('button[aria-controls][aria-expanded="false"]')
        .first()
        .click();
      await expect(page.getByRole('banner').locator('.ld-menu:visible')).toHaveCount(1);
      expect(await smallTargets(page)).toEqual([]);
      await page.keyboard.press('Escape');

      await page
        .getByRole('banner')
        .getByRole('button', { name: openMenuName(locale) })
        .click();
      await expect(page.getByRole('dialog')).toHaveCSS('opacity', '1');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);
      expect(await cutTexts(page, 'dialog[open]')).toEqual([]);
      expect(await smallTargets(page)).toEqual([]);
    });
  }

  for (const { path, name } of [
    { path: '/en/cars', name: 'Cars' },
    { path: '/en/drivers', name: 'Drivers' },
  ]) {
    test(`AC9 on ${path}, "${name}" only has aria-current="page" in the header, in the mobile menu and in the footer`, async ({
      page,
    }) => {
      await page.setViewportSize(DESKTOP);
      await page.goto(path);
      const current = mainMenu(page).locator('[aria-current]');
      await expect(current).toHaveText([name]);
      await expect(current).toHaveAttribute('aria-current', 'page');
      const [colour, others] = await Promise.all([
        current.evaluate((link) => getComputedStyle(link).color),
        mainMenu(page)
          .locator('a:not([aria-current])')
          .evaluateAll((links) => links.map((link) => getComputedStyle(link).color)),
      ]);
      expect(others).toHaveLength(3);
      expect(others).not.toContain(colour);
      await expect(page.getByRole('contentinfo').locator('[aria-current="page"]')).toHaveText([
        name,
      ]);

      await page.setViewportSize(PHONE);
      await waitForHydration(page);
      await page.getByRole('banner').getByRole('button', { name: 'Open menu' }).click();
      await expect(
        page
          .getByRole('dialog', { name: 'Menu' })
          .getByRole('navigation', { name: 'Main' })
          .locator('[aria-current="page"]'),
      ).toHaveText([name]);
    });
  }

  test('AC9 "Cars" and "Drivers" of the header open the two pages', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/vi');

    await mainMenu(page, 'vi').getByRole('link', { name: 'Đội xe' }).click();
    await expect(page).toHaveURL(/\/vi\/cars$/);
    await mainMenu(page, 'vi').getByRole('link', { name: 'Tài xế' }).click();
    await expect(page).toHaveURL(/\/vi\/drivers$/);
  });
});
