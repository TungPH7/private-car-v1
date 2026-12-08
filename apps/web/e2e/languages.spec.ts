import { expect, type Page } from '@playwright/test';

import { test } from './support/fixtures';

// The six languages of the web and their routing (PCAR-16, story "Sáu ngôn ngữ trên web" of the SPEC of PCAR-8):
// the language switcher of USR-HOME01.5, `/` moving to `/en`, unsupported prefixes, and the fonts of Korean, Japanese
// and Chinese. Redirects and status codes are read from the response the server sends, not only in the browser.

const LANGUAGES = [
  { prefix: 'en', tag: 'en', name: 'English' },
  { prefix: 'vi', tag: 'vi', name: 'Tiếng Việt' },
  { prefix: 'ko', tag: 'ko', name: '한국어' },
  { prefix: 'zh', tag: 'zh-Hans', name: '简体中文' },
  { prefix: 'ja', tag: 'ja', name: '日本語' },
  { prefix: 'fr', tag: 'fr', name: 'Français' },
] as const;

/**
 * Opens the language list once React has hydrated the page, when the theme switch of the footer presses the choice
 * saved: a click before that reaches no handler. The load event can come first, more so since the context of every test
 * routes the requests to Google (PCAR-43).
 */
const openLanguageList = async (page: Page, buttonName: string) => {
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout: 30_000,
  });
  const button = page.getByRole('button', { name: buttonName });
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  const listId = await button.getAttribute('aria-controls');
  return page.locator(`[id="${listId ?? ''}"]`);
};

test.describe('AC12 language switcher', () => {
  for (const { prefix, tag, name } of LANGUAGES.filter((language) => language.prefix !== 'en')) {
    test(`AC12 goes from /en to /${prefix}, with <html lang="${tag}">`, async ({ page }) => {
      await page.goto('/en');

      const list = await openLanguageList(page, 'Language: English');
      await list.getByRole('link', { name: new RegExp(name) }).click();

      await expect(page).toHaveURL(new RegExp(`/${prefix}$`));
      await expect(page.locator('html')).toHaveAttribute('lang', tag);
    });
  }

  test('AC12 stays on the same page and keeps its query', async ({ page }) => {
    await page.goto('/en/no-such-page?gclid=test-123&utm_source=google');

    const list = await openLanguageList(page, 'Language: English');
    await list.getByRole('link', { name: /Tiếng Việt/ }).click();

    await expect(page).toHaveURL(/\/vi\/no-such-page\?gclid=test-123&utm_source=google$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  });

  test('AC12 gives each row the hreflang and lang of its language, in the HTML of the server', async ({
    request,
  }) => {
    const html = await (await request.get('/en')).text();

    for (const { prefix, tag } of LANGUAGES) {
      expect(html).toMatch(
        new RegExp(`<a [^>]*href="/${prefix}"[^>]*hrefLang="${tag}"[^>]*lang="${tag}"`, 'i'),
      );
    }
  });

  test('AC12 closes the list on Escape and gives the focus back to its button', async ({
    page,
  }) => {
    await page.goto('/en');

    const list = await openLanguageList(page, 'Language: English');
    await expect(list).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(list).toBeHidden();
    await expect(page.getByRole('button', { name: 'Language: English' })).toBeFocused();
  });
});

test('AC13 lists each language in its own name and marks the one on view', async ({ page }) => {
  await page.goto('/ja');

  const list = await openLanguageList(page, '言語: 日本語');
  const links = list.getByRole('link');

  await expect(links).toHaveCount(6);
  for (const [index, { name }] of LANGUAGES.entries()) {
    await expect(links.nth(index)).toContainText(name);
  }
  await expect(list.locator('[aria-current="true"]')).toHaveCount(1);
  await expect(list.locator('[aria-current="true"]')).toContainText('日本語');
});

test.describe('AC14 the root of the site', () => {
  test('AC14 answers / with a 308 to /en and keeps the query', async ({ request }) => {
    const response = await request.get('/?gclid=test-123&utm_source=google', { maxRedirects: 0 });

    expect(response.status()).toBe(308);
    expect(new URL(response.headers()['location'] ?? '', 'http://host').pathname).toBe('/en');
    expect(new URL(response.headers()['location'] ?? '', 'http://host').search).toBe(
      '?gclid=test-123&utm_source=google',
    );
  });

  test('AC14 opens /en with the query when a visitor opens /', async ({ page }) => {
    await page.goto('/?gclid=test-123&utm_source=google');

    await expect(page).toHaveURL(/\/en\?gclid=test-123&utm_source=google$/);
  });

  test('AC14 does not guess the language from the browser', async ({ request }) => {
    const response = await request.get('/', {
      maxRedirects: 0,
      headers: { 'Accept-Language': 'ko-KR,ko;q=0.9' },
    });

    expect(response.status()).toBe(308);
    expect(new URL(response.headers()['location'] ?? '', 'http://host').pathname).toBe('/en');
    expect(response.headers()['set-cookie']).toBeUndefined();
  });
});

test.describe('AC15 unsupported prefixes', () => {
  for (const path of ['/de', '/de/routes', '/EN', '/zh-hans']) {
    test(`AC15 answers ${path} with a 404`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });

      expect(response.status()).toBe(404);
    });
  }

  test('AC15 shows the 404 of /de in English', async ({ page }) => {
    const response = await page.goto('/de');

    expect(response?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

test.describe('AC16 fonts of each language', () => {
  /**
   * The font of the dev tools of Next, which `next dev` alone serves, for its overlay: not a font of the page. Since the
   * context of every test routes the requests to Google (PCAR-43), Playwright turns the cache of the browser off, and
   * the request of this file then shows up before the test reads the fonts, where it was not seen before.
   */
  const NEXT_DEV_TOOLS_FONT = /^\/__nextjs_font\//;

  /**
   * The font stack the text of the page is drawn with, read on <main>: <body> has a font rule of its own in base.css,
   * and every element under it takes the stack of the :lang() of the page. Then every font file the page loaded, and
   * the files of the @font-face rules of Zalando Sans, resolved against their stylesheet.
   */
  const fontsOf = async (page: Page, path: string) => {
    const fontFiles: string[] = [];
    page.on('response', (response) => {
      const file = new URL(response.url()).pathname;
      if (response.request().resourceType() === 'font' && !NEXT_DEV_TOOLS_FONT.test(file)) {
        fontFiles.push(file);
      }
    });
    await page.goto(path);
    const { fontFamily, zalandoFiles } = await page.evaluate(async () => {
      await document.fonts.ready;
      const files = [...document.styleSheets].flatMap((sheet) =>
        [...sheet.cssRules]
          .filter((rule) => rule instanceof CSSFontFaceRule)
          .filter((face) => /Zalando Sans/.test(face.style.getPropertyValue('font-family')))
          .flatMap((face) =>
            [...face.style.getPropertyValue('src').matchAll(/url\("?([^")]+)"?\)/g)].map(
              (match) => new URL(match[1] ?? '', sheet.href ?? location.href).pathname,
            ),
          ),
      );
      const main = document.querySelector('main') ?? document.body;
      return { fontFamily: getComputedStyle(main).fontFamily, zalandoFiles: files };
    });
    return { fontFamily, fontFiles, zalandoFiles };
  };

  const CJK_STACKS = {
    ko: /^"?Zalando Sans"?, "?Zalando Sans Fallback"?, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", "Noto Sans KR", sans-serif$/,
    zh: /^"?Zalando Sans"?, "?Zalando Sans Fallback"?, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif$/,
    ja: /^"?Zalando Sans"?, "?Zalando Sans Fallback"?, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", Meiryo, "Noto Sans CJK JP", "Noto Sans JP", sans-serif$/,
  } as const;

  for (const [prefix, stack] of Object.entries(CJK_STACKS)) {
    test(`AC16 draws /${prefix} with the CJK fonts of the device and loads no font but Zalando Sans`, async ({
      page,
    }) => {
      const { fontFamily, fontFiles, zalandoFiles } = await fontsOf(page, `/${prefix}`);

      expect(fontFamily).toMatch(stack);
      expect(zalandoFiles.length).toBeGreaterThan(0);
      expect(fontFiles.filter((file) => !zalandoFiles.includes(file))).toEqual([]);
    });
  }

  for (const prefix of ['en', 'vi', 'fr']) {
    test(`AC16 draws /${prefix} with Zalando Sans and loads no other font`, async ({ page }) => {
      const { fontFamily, fontFiles, zalandoFiles } = await fontsOf(page, `/${prefix}`);

      expect(fontFamily).toMatch(/^"?Zalando Sans"?, "?Zalando Sans Fallback"?,/);
      expect(fontFamily).not.toMatch(/Gothic|PingFang|YaHei|Hiragino|CJK/);
      expect(fontFiles.length).toBeGreaterThan(0);
      expect(fontFiles.filter((file) => !zalandoFiles.includes(file))).toEqual([]);
    });
  }
});
