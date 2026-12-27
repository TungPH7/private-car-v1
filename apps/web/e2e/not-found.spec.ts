import { type APIRequestContext, expect, type Page } from '@playwright/test';

import { test } from './support/fixtures';

// The 404 page of the web, USR-ERR01 of PCAR-8 (Story PCAR-24): a path with no page, a sample page of the template or
// an unsupported prefix answers a real HTTP 404, with noindex and no canonical or hreflang, read from the response the
// server sends (Kiểm 7 of the SEO section of the SPEC); the page then shows the header, the footer and "Back to home"
// in the language of the URL, English for an unsupported prefix (AC5, AC15).
//
// Next sends the 404 as an error document that the browser renders from the data of the page: the status, the title
// and noindex are in the `<head>` of the response, while the header, the footer and the text come with the render in
// the browser. So the response tests read the HTML of the response, and the page tests the rendered page.

/** The `<head>` of an HTML document, as the server sent it. */
const headOf = (html: string) => html.split('</head>')[0] ?? '';

/** What a test checks on the response of a path. */
async function responseOf(request: APIRequestContext, path: string) {
  const response = await request.get(path, { maxRedirects: 0 });
  return { status: response.status(), head: headOf(await response.text()) };
}

/** The visible text of USR-ERR01 [2]–[5] and the parts of the layout around it. */
async function expectNotFoundPage(
  page: Page,
  copy: { lang: string; label: string; heading: string; backHome: string; home: string },
) {
  await expect(page.locator('html')).toHaveAttribute('lang', copy.lang);
  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByText(copy.label, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.heading);
  await expect(main.getByRole('link', { name: copy.backHome })).toHaveAttribute('href', copy.home);
  await expect(page.getByRole('banner').getByRole('link').first()).toHaveAttribute(
    'href',
    copy.home,
  );
}

test.describe('AC5 the 404 page of Lantern Drivers', () => {
  for (const path of ['/en/khong-co', '/en/products', '/en/login', '/en/account']) {
    test(`AC5 answers ${path} with 404, noindex, and no canonical or hreflang in the response`, async ({
      request,
    }) => {
      const { status, head } = await responseOf(request, path);

      expect(status).toBe(404);
      expect(head).toMatch(/<meta name="robots" content="noindex"\/?>/);
      expect(head).not.toMatch(/rel="canonical"/);
      expect(head).not.toMatch(/hreflang=/);
      expect(head).toMatch(/<title>Page not found · [^<]+<\/title>/);
    });
  }

  test('AC5 titles the 404 of /vi in Vietnamese in the response', async ({ request }) => {
    const { status, head } = await responseOf(request, '/vi/khong-co');

    expect(status).toBe(404);
    expect(head).toMatch(/<title>Không tìm thấy trang · [^<]+<\/title>/);
  });

  test('AC5 shows the header, the footer and "Back to home" to /en, in English', async ({
    page,
  }) => {
    const response = await page.goto('/en/products');

    expect(response?.status()).toBe(404);
    await expectNotFoundPage(page, {
      lang: 'en',
      label: 'Error 404',
      heading: 'Page not found',
      backHome: 'Back to home',
      home: '/en',
    });
    await expect(page).toHaveTitle(/^Page not found · /);
  });

  test('AC5 shows the 404 of /vi in Vietnamese, with "Về trang chủ" to /vi', async ({ page }) => {
    const response = await page.goto('/vi/khong-co');

    expect(response?.status()).toBe(404);
    await expectNotFoundPage(page, {
      lang: 'vi',
      label: 'Lỗi 404',
      heading: 'Không tìm thấy trang',
      backHome: 'Về trang chủ',
      home: '/vi',
    });
  });

  test('AC5 takes "Back to home" to the home page of the language', async ({ page }) => {
    await page.goto('/ja/khong-co');

    await page.getByRole('main').getByRole('link', { name: 'ホームに戻る' }).click();

    await expect(page).toHaveURL(/\/ja$/);
  });
});

test.describe('AC15 the 404 of an unsupported prefix', () => {
  test('AC15 answers /de with 404, noindex, and no canonical or hreflang in the response', async ({
    request,
  }) => {
    const { status, head } = await responseOf(request, '/de');

    expect(status).toBe(404);
    expect(head).toMatch(/<meta name="robots" content="noindex"\/?>/);
    expect(head).not.toMatch(/rel="canonical"/);
    expect(head).not.toMatch(/hreflang=/);
    expect(head).toMatch(/<title>Page not found · [^<]+<\/title>/);
  });

  test('AC15 shows the 404 of /de in English, with the wordmark and "Back to home" to /en', async ({
    page,
  }) => {
    const response = await page.goto('/de');

    expect(response?.status()).toBe(404);
    await expectNotFoundPage(page, {
      lang: 'en',
      label: 'Error 404',
      heading: 'Page not found',
      backHome: 'Back to home',
      home: '/en',
    });
  });
});
