import { expect, type Page, test } from '@playwright/test';

import { cutTexts, smallTargets } from '../../web/e2e/support/page-checks';
import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// The information pages in the admin (Story PCAR-161, ADM-INFO01 and ADM-INFO02 of docs/specs/PCAR-152/design.md): the
// list of the five pages, and the form of one of them in the 6 languages, on a desktop and on a phone. These tests save
// nothing: a save is tested through the admin and the web, in e2e/info-pages.spec.ts. The admin speaks Vietnamese here,
// as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const RAIL = { width: 768, height: 1024 };
const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 320, height: 640 };

const PAGES = [
  ['Giới thiệu', '/about'],
  ['Cách đặt xe', '/how-booking-works'],
  ['Chính sách hủy', '/cancellation-policy'],
  ['Chính sách quyền riêng tư', '/privacy-policy'],
  ['Điều khoản', '/terms'],
] as const;
const TABS = [/^English/, /^Tiếng Việt/, /^한국어/, /^中文/, /^日本語/, /^Français/] as const;
/** The first visit of a page waits for the dev server to build it. */
const FIRST_VISIT_MS = 20_000;
const TITLE = 'Tiêu đề trang (H1)';
const DESCRIPTION = 'Mô tả cho Google';
const BODY = 'Nội dung';
const API_PATH = '**/api/v1/admin/info-pages/terms';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

/** A field of the language in view. */
function field(page: Page, name: string) {
  return page.getByRole('textbox', { name, exact: true });
}

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

async function openList(page: Page, baseURL: string | undefined): Promise<void> {
  await signIn(page, baseURL);
  await page.goto('/pages');
  await expect(page.getByRole('heading', { level: 2, name: '5 trang' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Sửa trang/ })).toHaveCount(5);
}

async function openForm(page: Page, code: string): Promise<void> {
  await page.goto(`/pages/${code}`);
  await expect(page.getByRole('tab')).toHaveCount(TABS.length, { timeout: FIRST_VISIT_MS });
}

function overflows(page: Page): Promise<boolean> {
  return page.evaluate<boolean>(
    'document.documentElement.scrollWidth > document.documentElement.clientWidth',
  );
}

/** Keeps the errors of the console, and the saves the page sends. */
function watch(page: Page) {
  const errors: string[] = [];
  const saves: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (request) => {
    if (request.method() === 'PUT') saves.push(request.url());
  });
  return { errors, saves };
}

/**
 * The texts that do not read whole, at the foot of the page: the save bar is at its own place there, not over the
 * fields that scroll under it.
 */
async function textsCut(page: Page) {
  await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
  return cutTexts(page);
}

/**
 * The controls smaller than 44 px, but for a link inside a sentence, whose size WCAG 2.2 leaves to the line of text, and
 * the devtools that only the dev server has. The file picker is hidden behind "Chọn ảnh", 1 px wide.
 */
async function smallControls(page: Page) {
  const exempt = ['Cài đặt → Kênh liên hệ', 'Open Tanstack query devtools'];
  return (await smallTargets(page)).filter(
    ({ name, width }) => width > 1 && !exempt.includes(name),
  );
}

for (const viewport of [DESKTOP, PHONE]) {
  test(`AC18 opens "Trang thông tin" from the Content group of the sidebar: five pages with their path, languages and last edit, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const { errors } = watch(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    if (viewport === PHONE) await page.getByRole('button', { name: 'Mở menu' }).click();
    const content = page
      .getByRole('navigation')
      .getByRole('group', { name: 'Nội dung' })
      .filter({ visible: true });
    await expect(content.getByRole('link').last()).toHaveText('Trang thông tin');
    await content.getByRole('link', { name: 'Trang thông tin' }).click();

    await expect(page).toHaveURL(/\/pages$/, { timeout: FIRST_VISIT_MS });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trang thông tin');
    const tabs = page.getByRole('navigation', { name: 'Nội dung của web' });
    await expect(tabs.getByRole('link', { name: 'Trang', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(tabs.getByRole('link', { name: /^Câu hỏi thường gặp, \d+ câu hỏi$/ })).toHaveCount(
      1,
    );
    const rows = page.locator('main tbody tr');
    await expect(rows).toHaveCount(PAGES.length);
    for (const [index, [name, path]] of PAGES.entries()) {
      const row = rows.nth(index);
      await expect(row).toContainText(name);
      await expect(row).toContainText(path);
      await expect(row.getByRole('img', { name: /^Đã có nội dung: English, / })).toBeVisible();
      await expect(row.locator('time')).toHaveText(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
    }
    expect(await overflows(page)).toBe(false);

    await page.getByRole('link', { name: 'Sửa trang Chính sách hủy' }).click();
    await expect(page).toHaveURL(/\/pages\/cancellation-policy$/, { timeout: FIRST_VISIT_MS });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chính sách hủy');
    await expect(page.getByRole('tab')).toHaveCount(TABS.length);
    expect(errors).toEqual([]);
  });

  test(`AC18 says which languages changed, asks before it leaves, and "Hủy thay đổi" puts the saved text back, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const { errors, saves } = watch(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    await openForm(page, 'terms');
    const saved = await field(page, TITLE).inputValue();

    await field(page, TITLE).fill('Changed');
    await expect(page.getByText('Có thay đổi chưa lưu ở EN')).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: 'Trang thông tin' }).click();
    const question = page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
    await question.getByRole('button', { name: 'Ở lại' }).click();
    await expect(field(page, TITLE)).toHaveValue('Changed');
    await button(page, 'Hủy thay đổi').click();

    await expect(field(page, TITLE)).toHaveValue(saved);
    await expect(page.getByText(/Có thay đổi chưa lưu/)).toHaveCount(0);
    await expect(button(page, 'Lưu')).toBeFocused();
    expect(errors).toEqual([]);
    expect(saves).toEqual([]);
  });
}

test('AC19 refuses an English text left out, a language half written and a wrong link, and saves nothing', async ({
  page,
  baseURL,
}) => {
  const { saves } = watch(page);
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await openForm(page, 'terms');

  await field(page, DESCRIPTION).fill('');
  await page.getByRole('tab', { name: /^日本語/ }).click();
  await field(page, TITLE).fill('');
  await page.getByRole('tab', { name: /^Français/ }).click();
  await field(page, BODY).fill('## Titre\n[Lien](javascript:alert(1))');
  await button(page, 'Lưu').click();

  const summary = page.getByRole('alert');
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('Có 3 lỗi, chưa lưu.');
  await expect(summary.getByRole('link')).toHaveText([
    'Tiếng Anh, Mô tả cho Google: Điền mô tả tiếng Anh.',
    'Tiếng Nhật, Tiêu đề trang (H1): Điền đủ tiêu đề, mô tả và nội dung, hoặc để trống cả ba.',
    'Tiếng Pháp, Nội dung: Link chỉ nhận /đường-dẫn, https:// hay mailto:.',
  ]);
  await summary.getByRole('link', { name: /^Tiếng Nhật/ }).click();
  await expect(field(page, TITLE)).toBeFocused();
  await expect(field(page, TITLE)).toHaveAttribute('aria-invalid', 'true');
  await page.reload();
  await expect(field(page, DESCRIPTION)).not.toHaveValue('');
  expect(saves).toEqual([]);
});

test('AC19 the toolbar formats the text, and the preview draws it as the web does and runs no HTML', async ({
  page,
  baseURL,
}) => {
  const { errors } = watch(page);
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await openForm(page, 'terms');
  const body = field(page, BODY);

  await body.fill('Free cancellation');
  await body.press('Control+a');
  await button(page, 'Đậm').click();
  await expect(body).toHaveValue('**Free cancellation**');
  await expect(body).toBeFocused();
  await body.fill(
    '## Title of {brand}\n**Bold** and [a link](/contact)\n\n- One\n- Two\n\n<img src=x onerror="window.hacked=1">',
  );
  await button(page, 'Xem trước').click();

  const preview = page.getByRole('group', { name: 'Xem trước nội dung' });
  await expect(preview.getByRole('heading', { level: 2 })).toHaveText(/^Title of [^{]+$/);
  await expect(preview.getByRole('listitem')).toHaveText(['One', 'Two']);
  await expect(preview.getByRole('link', { name: 'a link' })).toHaveAttribute(
    'href',
    /\/en\/contact$/,
  );
  await expect(preview).toContainText('<img src=x onerror="window.hacked=1">');
  await expect(preview.locator('img')).toHaveCount(0);
  expect(await page.evaluate('window.hacked')).toBeUndefined();
  await button(page, 'Soạn').click();
  await expect(body).toHaveValue(/^## Title of \{brand\}/);
  expect(errors).toEqual([]);
});

for (const [theme, mode] of [
  ['default', 'light'],
  ['default', 'dark'],
  ['christmas', 'light'],
] as const) {
  test(`AC27 axe finds no violation on the list and the form, their errors and the preview, theme ${theme}, ${mode}`, async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    await page.route('**/api/v1/site-settings', async (route) => {
      const response = await route.fetch();
      const settings = (await response.json()) as Record<string, unknown>;
      await route.fulfill({ response, json: { ...settings, holidayTheme: theme } });
    });
    await page.emulateMedia({ colorScheme: mode });
    await page.setViewportSize(DESKTOP);
    await signIn(page, baseURL);
    const violations = async () =>
      (await scanWcag(page)).violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map(({ target }) => target.join(' ')),
      }));

    for (const viewport of [DESKTOP, PHONE]) {
      await test.step(`${viewport.width} px`, async () => {
        await page.setViewportSize(viewport);
        await page.goto('/pages');
        await expect(page.getByRole('link', { name: /^Sửa trang/ })).toHaveCount(5);
        await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
        expect(await violations()).toEqual([]);

        for (const code of ['about', 'cancellation-policy']) {
          await openForm(page, code);
          expect(await violations()).toEqual([]);
        }
        await field(page, TITLE).fill('');
        await button(page, 'Lưu').click();
        await expect(page.getByRole('alert')).toBeFocused();
        expect(await violations()).toEqual([]);
        await button(page, 'Xem trước').click();
        await expect(page.getByRole('group', { name: 'Xem trước nội dung' })).toBeVisible();
        expect(await violations()).toEqual([]);
        await button(page, 'Hủy thay đổi').click();
      });
    }
  });
}

test('AC27 at 390 px the list and the form in the 6 languages have no sideways scroll, no cut text and targets of 44 px', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize(PHONE);
  await openList(page, baseURL);
  expect(await overflows(page)).toBe(false);
  expect(await textsCut(page)).toEqual([]);
  expect(await smallControls(page)).toEqual([]);

  for (const [, path] of PAGES) {
    await test.step(path, async () => {
      await openForm(page, path.slice(1));
      for (const name of TABS) {
        await page.getByRole('tab', { name }).click();
        expect(await overflows(page)).toBe(false);
        expect(await textsCut(page)).toEqual([]);
        expect(await smallControls(page)).toEqual([]);
        await button(page, 'Xem trước').click();
        expect(await overflows(page)).toBe(false);
        expect(await textsCut(page)).toEqual([]);
        await button(page, 'Soạn').click();
      }
    });
  }
  // The six tabs fit the screen.
  const tabs = "document.querySelector('[role=tablist]')";
  expect(await page.evaluate(`${tabs}.scrollWidth <= ${tabs}.clientWidth`)).toBe(true);
});

for (const viewport of [RAIL, SMALL_PHONE]) {
  test(`AC27 the list and the form fit ${viewport.width} px`, async ({ page, baseURL }) => {
    await page.setViewportSize(viewport);
    await openList(page, baseURL);
    expect(await overflows(page)).toBe(false);
    expect(await textsCut(page)).toEqual([]);

    await openForm(page, 'about');
    await field(page, TITLE).fill('Changed');
    expect(await overflows(page)).toBe(false);
    expect(await textsCut(page)).toEqual([]);
  });
}

test('AC30 the api refuses a save with no account of the admin, and the page stays as it was', async ({
  page,
  baseURL,
}) => {
  await signIn(page, baseURL);
  await openForm(page, 'terms');
  const saved = await field(page, TITLE).inputValue();

  // No Authorization header: the account of the admin is in the memory of its page alone.
  const answer = await page.request.put('/api/v1/admin/info-pages/terms', {
    data: { imageId: null, translations: {}, version: 0 },
  });

  expect(answer.status()).toBe(401);
  await page.reload();
  await expect(field(page, TITLE)).toHaveValue(saved);
});

test('AC30 says that the account has no right when the api answers 403, and keeps the text', async ({
  page,
  baseURL,
}) => {
  await page.route(API_PATH, (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({ status: 403, json: { status: 403, code: 'ACCESS_DENIED' } })
      : route.fallback(),
  );
  await signIn(page, baseURL);
  await openForm(page, 'terms');

  await field(page, TITLE).fill('Changed');
  await button(page, 'Lưu').click();

  await expect(page.getByRole('alert')).toHaveText('Tài khoản này không có quyền sửa trang.');
  await expect(field(page, TITLE)).toHaveValue('Changed');
  await expect(page.getByText('Có thay đổi chưa lưu ở EN')).toBeVisible();
});
