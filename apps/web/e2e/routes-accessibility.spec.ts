import { type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { expect, type Page } from '@playwright/test';

import { scanWcag } from './support/axe';
import { test } from './support/fixtures';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-52 (Story PCAR-95): the languages and the accessibility of the pages and blocks of the Epic, the home page
// with the message bar (USR-HOME01.22–.29), the route list (USR-ROUT01) and the route page (USR-ROUT02).
// - AC33: no string of the interface shows as a raw key, or in English on a page of another language, proper names
//   aside (as AC17 of PCAR-8); /ko, /zh and /ja load no CJK font file (as AC16 of PCAR-8).
// - AC34: axe finds no violation in the four combinations of the default and the Christmas theme with the light and the
//   dark mode; every control works from the keyboard with a focus ring one can see; every touch target is at least 44 px
//   on a phone (NFR24).
//
// The holiday theme comes from the site settings of the api only, so the pages run on a web of their own: its stub api
// answers the site settings the test chooses, and passes every other request on to the api this machine starts, with the
// seed of the dev profile (PCAR-61): routes with every block, places and images. Hence the tag @local.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;
const PORTS = STUB_SITE_PORTS.routesAccessibility;
const WEB_URL = `http://localhost:${PORTS.web}`;

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
type Locale = (typeof LOCALES)[number];

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
/** --tap-min of tokens.css: the smallest touch target on a phone (NFR24, NFR25 of PCAR-8). */
const TAP_MIN = 44;

/** Two routes of the seed with every block between them, published in every language, by their slug in each. */
const SEED_ROUTES: Record<Locale, readonly [string, string]> = {
  // Hue → Hoi An: cover, intro, stops, included and excluded. Da Nang Airport → Hoi An: the airport pickup block.
  en: ['hue-to-hoi-an', 'da-nang-airport-to-hoi-an'],
  vi: ['hue-di-hoi-an', 'san-bay-da-nang-di-hoi-an'],
  ko: ['hue-to-hoi-an', 'da-nang-airport-to-hoi-an'],
  zh: ['hue-to-hoi-an', 'da-nang-airport-to-hoi-an'],
  ja: ['hue-to-hoi-an', 'da-nang-airport-to-hoi-an'],
  fr: ['hue-a-hoi-an', 'aeroport-da-nang-a-hoi-an'],
};

/** The home page with the message bar, the route list and the two route pages, in a language. */
const pagesOf = (locale: Locale): string[] => [
  `/${locale}`,
  `/${locale}/routes`,
  ...SEED_ROUTES[locale].map((slug) => `/${locale}/routes/${slug}`),
];

/** The site settings of the stub api: WhatsApp, so the home page has the message bar, and the holiday theme. */
const settingsWith = (holidayTheme: 'default' | 'christmas') => ({
  brandName: 'Lantern Drivers',
  holidayTheme,
  contactChannels: { whatsapp: '15555550100', zalo: '15555550101', phone: '15555550102' },
  updatedAt: '2026-12-18T10:00:00Z',
});

type MessageTree = { [key: string]: string | MessageTree };

function readMessages(locale: Locale): MessageTree {
  const webDir = dirname(test.info().project.testDir);
  return JSON.parse(
    readFileSync(join(webDir, 'messages', `${locale}.json`), 'utf8'),
  ) as MessageTree;
}

/** Every leaf of a tree of messages, as `Namespace.key` and its string. */
function leaves(tree: MessageTree, prefix = ''): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : leaves(value, `${prefix}${key}.`),
  );
}

/** A message as the page shows it: the tags of rich text, such as `<accent>`, dropped. */
const plain = (text: string) => text.replace(/<\/?[a-z]+>/g, '');

/**
 * Every text of the page, hidden lists and the closed menu included, and every name, alternative and hint the page
 * sets in an attribute.
 */
function textsOf(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const values: string[] = [document.title];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement?.tagName;
      if (parent === 'SCRIPT' || parent === 'STYLE') continue;
      const text = node.textContent?.trim();
      if (text) values.push(text);
    }
    for (const attribute of ['aria-label', 'alt', 'placeholder', 'title']) {
      for (const element of document.querySelectorAll(`[${attribute}]`)) {
        const value = element.getAttribute(attribute)?.trim();
        if (value) values.push(value);
      }
    }
    for (const element of document.querySelectorAll('h1, h2, h3, p, li, label, button, a')) {
      values.push(element.textContent?.trim() ?? '');
    }
    return values;
  });
}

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

/** How long a page may take to hydrate while a full run keeps the machine busy. */
const HYDRATION_TIMEOUT_MS = 30_000;

/**
 * Opens a page of the stub web in a mode of the device, and waits for its H1, its theme and, on a page with the message
 * bar, its hydration: until then the button of the bar is a link to WhatsApp, which React then replaces with the submit
 * of the form (USR-HOME01.29). A pass of the keyboard that starts earlier tags the link, and the button that takes its
 * place is neither tagged nor reached.
 */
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
  const messageBar = page.locator('form.ld-search');
  if ((await messageBar.count()) > 0) {
    await expect(messageBar.locator('button[type="submit"]'), path).toHaveCount(1, {
      timeout: HYDRATION_TIMEOUT_MS,
    });
  }
}

/** A control of the page, as a keyboard pass or a probe of touch targets reports it. */
interface Control {
  readonly id: string;
  readonly name: string;
}

const CONTROLS =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';

/**
 * The outline and the box-shadow of a control and of its four nearest ancestors, where a ring may be drawn: the active
 * element of the page, or the control of that `data-pcar95` mark. Null when there is none, or the body has the focus.
 */
function ringStylesOf(
  page: Page,
  id: string | null,
): Promise<(Control & { styles: string[] }) | null> {
  return page.evaluate((mark) => {
    const element =
      mark === null ? document.activeElement : document.querySelector(`[data-pcar95="${mark}"]`);
    if (!element || element === document.body) return null;
    const styles: string[] = [];
    for (
      let node: Element | null = element, depth = 0;
      node && depth < 5;
      node = node.parentElement, depth += 1
    ) {
      const style = getComputedStyle(node);
      styles.push(
        `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}|${style.boxShadow}`,
      );
    }
    return {
      id: element.getAttribute('data-pcar95') ?? `untagged ${element.tagName}`,
      name: (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 60),
      styles,
    };
  }, id);
}

/**
 * Tabs through the whole page from its top, and returns each control that took the focus, with whether a ring showed
 * on it or on one of its four nearest ancestors: their `outline` or `box-shadow` differ from the same styles once the
 * focus has left. Then every visible control of the page that the keyboard never reached.
 */
async function keyboardPass(page: Page): Promise<{ withoutRing: Control[]; unreached: Control[] }> {
  await page.evaluate((selector) => {
    document.querySelectorAll(selector).forEach((element, index) => {
      element.setAttribute('data-pcar95', String(index));
    });
  }, CONTROLS);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  const seen: (Control & { styles: string[] })[] = [];
  for (let step = 0; step < 300; step += 1) {
    await page.keyboard.press('Tab');
    const current = await ringStylesOf(page, null);
    if (current === null) break;
    // Tab moves through the parts of a date and time field, which stays the active element meanwhile.
    if (seen.at(-1)?.id === current.id) continue;
    if (seen.some((entry) => entry.id === current.id)) break;
    seen.push(current);
  }

  // The same styles with the focus gone, and the pointer away, so its hover plays no part.
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const withoutRing: Control[] = [];
  for (const entry of seen) {
    const blurred = await ringStylesOf(page, entry.id);
    if (blurred === null || blurred.styles.every((style, index) => style === entry.styles[index])) {
      withoutRing.push({ id: entry.id, name: entry.name });
    }
  }

  const reached = new Set(seen.map((entry) => entry.id));
  const visible = await page.evaluate((selector) => {
    return [...document.querySelectorAll(selector)]
      .filter((element) => {
        if (element.closest('[inert], [hidden], nextjs-portal')) return false;
        if ((element as HTMLButtonElement).disabled) return false;
        const box = element.getBoundingClientRect();
        return (
          box.width > 0 && box.height > 0 && element.checkVisibility({ visibilityProperty: true })
        );
      })
      .map((element) => ({
        id: element.getAttribute('data-pcar95') ?? '',
        name: (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 60),
      }));
  }, CONTROLS);
  return { withoutRing, unreached: visible.filter((control) => !reached.has(control.id)) };
}

/**
 * Every visible control of the page whose touch target is under 44 px in width or height: the larger of its own box,
 * the box of its ::before or ::after (where a control widens its target), and the label it sits in.
 */
function smallTargets(page: Page): Promise<(Control & { width: number; height: number })[]> {
  return page.evaluate(
    ([selector, min]) => {
      const sizeOf = (element: Element) => {
        const box = element.getBoundingClientRect();
        let width = box.width;
        let height = box.height;
        for (const pseudo of ['::before', '::after']) {
          const style = getComputedStyle(element, pseudo);
          if (style.content === 'none' || style.display === 'none') continue;
          width = Math.max(width, parseFloat(style.width) || 0);
          height = Math.max(height, parseFloat(style.height) || 0);
        }
        const label = element.closest('label');
        if (label) {
          const own = label.getBoundingClientRect();
          width = Math.max(width, own.width);
          height = Math.max(height, own.height);
        }
        return { width: Math.round(width), height: Math.round(height) };
      };
      return [...document.querySelectorAll(selector)]
        .filter((element) => {
          if (element.closest('[inert], [hidden], nextjs-portal')) return false;
          const box = element.getBoundingClientRect();
          return (
            box.width > 0 && box.height > 0 && element.checkVisibility({ visibilityProperty: true })
          );
        })
        .map((element) => ({
          id: element.getAttribute('data-pcar95') ?? element.tagName,
          name: (element.getAttribute('aria-label') ?? element.textContent ?? '')
            .trim()
            .slice(0, 60),
          ...sizeOf(element),
        }))
        .filter((target) => target.width < min || target.height < min);
    },
    [CONTROLS, TAP_MIN] as const,
  );
}

test.describe('AC33 and AC34 on the pages of Epic PCAR-52 @local', () => {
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
    test(`AC33 the new pages in ${locale} show no raw key${locale === 'en' ? '' : ' and no English string'}`, async ({
      page,
    }) => {
      const english = leaves(readMessages('en'));
      const keys = new Set(english.map(([key]) => key));
      const own = new Map(leaves(readMessages(locale)));
      // The strings of en.json that this language writes differently; a proper name that stays the same in every
      // language, such as WhatsApp, is not one of them.
      const englishOnly = new Set(
        english.filter(([key, text]) => own.get(key) !== text).map(([, text]) => plain(text)),
      );

      for (const path of pagesOf(locale)) {
        const response = await page.goto(`${WEB_URL}${path}`);
        expect(response?.status(), path).toBe(200);
        await expect(page.locator('html')).toHaveAttribute(
          'lang',
          locale === 'zh' ? 'zh-Hans' : locale,
        );
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        const texts = await textsOf(page);
        expect(
          texts.filter((text) => keys.has(text)),
          path,
        ).toEqual([]);
        if (locale !== 'en') {
          expect(
            texts.filter((text) => englishOnly.has(text)),
            path,
          ).toEqual([]);
        }
      }
    });
  }

  for (const locale of ['ko', 'zh', 'ja'] as const) {
    test(`AC33 /${locale} and its route pages load no CJK font file`, async ({ page }) => {
      for (const path of pagesOf(locale)) {
        const fontFiles: string[] = [];
        const listener = (response: { url(): string; request(): { resourceType(): string } }) => {
          if (response.request().resourceType() === 'font')
            fontFiles.push(new URL(response.url()).pathname);
        };
        page.on('response', listener);
        await page.goto(`${WEB_URL}${path}`);
        const zalandoFiles = await page.evaluate(async () => {
          await document.fonts.ready;
          return [...document.styleSheets].flatMap((sheet) =>
            [...sheet.cssRules]
              .filter((rule) => rule instanceof CSSFontFaceRule)
              .filter((face) => /Zalando Sans/.test(face.style.getPropertyValue('font-family')))
              .flatMap((face) =>
                [...face.style.getPropertyValue('src').matchAll(/url\("?([^")]+)"?\)/g)].map(
                  (match) => new URL(match[1] ?? '', sheet.href ?? location.href).pathname,
                ),
              ),
          );
        });
        page.off('response', listener);

        expect(zalandoFiles.length, path).toBeGreaterThan(0);
        expect(
          fontFiles.filter((file) => !zalandoFiles.includes(file)),
          path,
        ).toEqual([]);
      }
    });
  }

  const COMBINATIONS = [
    { holiday: 'christmas', mode: 'light' },
    { holiday: 'christmas', mode: 'dark' },
    { holiday: 'default', mode: 'light' },
    { holiday: 'default', mode: 'dark' },
  ] as const;

  for (const { holiday, mode } of COMBINATIONS) {
    test(`AC34 axe finds no violation on the new pages, ${holiday} ${mode}, on a phone and a desktop`, async ({
      page,
    }) => {
      api?.setMode({ kind: 'answer', body: settingsWith(holiday) });
      await revalidateHolidayTheme(page);
      await expect
        .poll(() => holidayOf(page, '/en'), { timeout: 30_000, intervals: [1_000] })
        .toBe(holiday);

      for (const viewport of [PHONE, DESKTOP]) {
        await page.setViewportSize(viewport);
        for (const path of pagesOf('en')) {
          await test.step(`${path} at ${viewport.width} px`, async () => {
            await openPage(page, path, mode, holiday);
            const { violations } = await scanWcag(page);
            const found = violations.map((violation) => ({
              rule: violation.id,
              targets: violation.nodes.map((node) => node.target.join(' ')),
            }));
            expect(found, `${path} at ${viewport.width} px`).toEqual([]);
          });
        }
      }
    });
  }

  for (const viewport of [PHONE, DESKTOP]) {
    test(`AC34 at ${viewport.width} px, the keyboard reaches every control of the new pages, with a focus ring`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      for (const path of pagesOf('en')) {
        await openPage(page, path, 'light', 'default');
        const { withoutRing, unreached } = await keyboardPass(page);
        expect.soft(unreached, `${path}: not reached by Tab`).toEqual([]);
        expect.soft(withoutRing, `${path}: no focus ring`).toEqual([]);
      }
    });
  }

  test('AC34 at 390 px, every touch target of the new pages is at least 44 px', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    for (const path of pagesOf('en')) {
      await openPage(page, path, 'light', 'default');
      expect.soft(await smallTargets(page), path).toEqual([]);
    }
  });
});
