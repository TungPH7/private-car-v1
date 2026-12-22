import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { expect, type Page } from '@playwright/test';

import { scanWcag } from './support/axe';
import { test } from './support/fixtures';
import {
  fontFilesBesidesZalando,
  keyboardPass,
  leaves,
  plain,
  readMessages,
  smallTargets,
  textsOf,
} from './support/page-checks';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-104 (Story PCAR-109, Sub-task PCAR-111). AC13 on the list of day trips (USR-TRIP01), in the six languages:
// no string of the interface shows as a raw key, or in English on a page of another language, proper names aside; /ko,
// /zh and /ja load no CJK font file; axe finds no violation in the four combinations of the default and the Christmas
// theme with the light and the dark mode; every control works from the keyboard with a focus ring one can see; every
// touch target is at least 44 px on a phone.
//
// The holiday theme comes from the site settings of the api only, so the page runs on a web of its own: its stub api
// answers the site settings the test chooses, and passes every other request on to the api this machine starts, with the
// seed of the dev profile (PCAR-110): the tours, places and images. Hence the tag @local.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;
const PORTS = STUB_SITE_PORTS.dayTripsAccessibility;
const WEB_URL = `http://localhost:${PORTS.web}`;

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
type Locale = (typeof LOCALES)[number];

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** The list of day trips of a language. */
const pathOf = (locale: Locale): string => `/${locale}/day-trips`;

/** The site settings of the stub api: three chat channels, and the holiday theme. */
const settingsWith = (holidayTheme: 'default' | 'christmas') => ({
  brandName: 'Lantern Drivers',
  holidayTheme,
  contactChannels: { whatsapp: '15555550100', zalo: '15555550101', phone: '15555550102' },
  updatedAt: '2026-12-22T10:00:00Z',
});

/** Calls the webhook of the web as the api does after a change of the holiday theme. */
async function revalidateHolidayTheme(page: Page): Promise<void> {
  const webhook = await page.request.post(`${WEB_URL}/api/revalidate`, {
    headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
    data: { tags: ['holiday-theme'] },
  });
  expect(webhook.status()).toBe(200);
}

/** The holiday theme on the <html> of the response, as the server rendered it. */
async function holidayOf(page: Page, path: string): Promise<string | undefined> {
  const html = await (await page.request.get(`${WEB_URL}${path}`)).text();
  return /<html[^>]*\sdata-holiday="([^"]*)"/.exec(html)?.[1];
}

/** Opens the list of day trips of the stub web in a mode of the device, and waits for its H1 and its theme. */
async function openPage(
  page: Page,
  path: string,
  mode: 'light' | 'dark',
  holiday: 'default' | 'christmas',
): Promise<void> {
  await page.emulateMedia({ colorScheme: mode });
  const response = await page.goto(`${WEB_URL}${path}`);
  expect(response?.status(), path).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
  await expect(page.locator('html')).toHaveAttribute('data-holiday', holiday);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test.describe('AC13 on the list of day trips @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 600_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api, API_URL);
    api.setMode({ kind: 'answer', body: settingsWith('default') });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS);
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  for (const locale of LOCALES) {
    test(`AC13 /${locale}/day-trips shows no raw key${locale === 'en' ? '' : ' and no English string'}`, async ({
      page,
    }) => {
      const webDir = dirname(test.info().project.testDir);
      const english = leaves(readMessages(webDir, 'en'));
      const keys = new Set(english.map(([key]) => key));
      const own = new Map(leaves(readMessages(webDir, locale)));
      // The strings of en.json that this language writes differently; a proper name that stays the same in every
      // language, such as WhatsApp, is not one of them.
      const englishOnly = new Set(
        english.filter(([key, text]) => own.get(key) !== text).map(([, text]) => plain(text)),
      );

      const response = await page.goto(`${WEB_URL}${pathOf(locale)}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute(
        'lang',
        locale === 'zh' ? 'zh-Hans' : locale,
      );
      await expect(page.locator('.ld-route-card').first()).toBeVisible();

      const texts = await textsOf(page);
      expect(texts.filter((text) => keys.has(text))).toEqual([]);
      if (locale !== 'en') {
        expect(texts.filter((text) => englishOnly.has(text))).toEqual([]);
      }
    });
  }

  for (const locale of ['ko', 'zh', 'ja'] as const) {
    test(`AC13 /${locale}/day-trips loads no CJK font file`, async ({ page }) => {
      const { zalandoFiles, others } = await fontFilesBesidesZalando(
        page,
        `${WEB_URL}${pathOf(locale)}`,
      );

      expect(zalandoFiles).toBeGreaterThan(0);
      expect(others).toEqual([]);
    });
  }

  const COMBINATIONS = [
    { holiday: 'christmas', mode: 'light' },
    { holiday: 'christmas', mode: 'dark' },
    { holiday: 'default', mode: 'light' },
    { holiday: 'default', mode: 'dark' },
  ] as const;

  for (const { holiday, mode } of COMBINATIONS) {
    test(`AC13 axe finds no violation on /en/day-trips, ${holiday} ${mode}, on a phone and a desktop`, async ({
      page,
    }) => {
      api?.setMode({ kind: 'answer', body: settingsWith(holiday) });
      await revalidateHolidayTheme(page);
      await expect
        .poll(() => holidayOf(page, '/en'), { timeout: 30_000, intervals: [1_000] })
        .toBe(holiday);

      for (const viewport of [PHONE, DESKTOP]) {
        await page.setViewportSize(viewport);
        await openPage(page, pathOf('en'), mode, holiday);
        const { violations } = await scanWcag(page);
        const found = violations.map((violation) => ({
          rule: violation.id,
          targets: violation.nodes.map((node) => node.target.join(' ')),
        }));
        expect(found, `at ${viewport.width} px`).toEqual([]);
      }
    });
  }

  for (const viewport of [PHONE, DESKTOP]) {
    test(`AC13 at ${viewport.width} px, the keyboard reaches every control of /en/day-trips, with a focus ring`, async ({
      page,
    }) => {
      api?.setMode({ kind: 'answer', body: settingsWith('default') });
      await revalidateHolidayTheme(page);
      await expect
        .poll(() => holidayOf(page, '/en'), { timeout: 30_000, intervals: [1_000] })
        .toBe('default');
      await page.setViewportSize(viewport);
      await openPage(page, pathOf('en'), 'light', 'default');

      const { withoutRing, unreached } = await keyboardPass(page);

      expect.soft(unreached, 'not reached by Tab').toEqual([]);
      expect.soft(withoutRing, 'no focus ring').toEqual([]);
    });
  }

  test('AC13 at 390 px, every touch target of /en/day-trips is at least 44 px', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await openPage(page, pathOf('en'), 'light', 'default');

    expect(await smallTargets(page)).toEqual([]);
  });
});
