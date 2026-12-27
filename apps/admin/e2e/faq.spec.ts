import { expect, type Locator, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// The FAQ in the admin (Story PCAR-162, ADM-INFO03 of docs/specs/PCAR-152/design.md): the list with its groups, its
// order and its switches, and the dialog of a question, on a desktop and on a phone. These tests save nothing: a save is
// tested through the admin and the web, in e2e/faq.spec.ts, with the texts and the targets of the dialog on a phone. The
// admin speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const GROUPS = ['Đặt xe', 'Giá và thanh toán', 'Đón sân bay', 'Hủy và thay đổi'] as const;
/** The first visit of a page waits for the dev server to build it. */
const FIRST_VISIT_MS = 20_000;
const FAQ_API = '**/api/v1/admin/faq-*';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

function button(scope: Page | Locator, name: string) {
  return scope.getByRole('button', { name, exact: true });
}

const list = (page: Page) => page.getByRole('list', { name: 'Câu hỏi', exact: true });
const rows = (page: Page) => list(page).getByRole('listitem');
const chips = (page: Page) => page.getByRole('group', { name: 'Lọc theo nhóm' });
const dialogOf = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });

async function openFaq(page: Page): Promise<void> {
  await page.goto('/pages/faq');
  await expect(list(page)).toBeVisible({ timeout: FIRST_VISIT_MS });
}

/** The questions on screen, in order. */
function questions(page: Page): Promise<string[]> {
  return list(page).locator('.rows__title').allTextContents();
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
    if (['PUT', 'POST', 'DELETE'].includes(request.method()) && request.url().includes('/faq-'))
      saves.push(`${request.method()} ${request.url()}`);
  });
  return { errors, saves };
}

for (const viewport of [DESKTOP, PHONE]) {
  test(`AC20 opens from the tab of "Trang thông tin", with the questions by group and a filter, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const { errors } = watch(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    await page.goto('/pages');
    await page.getByRole('link', { name: /^Câu hỏi thường gặp, \d+ câu hỏi$/ }).click();

    await expect(page).toHaveURL(/\/pages\/faq$/, { timeout: FIRST_VISIT_MS });
    await expect(list(page)).toBeVisible();
    const all = await rows(page).count();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trang thông tin');
    await expect(
      page.getByRole('link', { name: `Câu hỏi thường gặp, ${all} câu hỏi` }),
    ).toHaveAttribute('aria-current', 'page');
    if (viewport === PHONE)
      await expect(page.getByRole('banner').getByText('Câu hỏi thường gặp')).toBeVisible();
    await expect(
      rows(page)
        .first()
        .getByRole('img', { name: /^Đã có nội dung: / }),
    ).toBeVisible();

    let total = 0;
    for (const group of GROUPS) {
      const chip = chips(page).getByRole('button', { name: new RegExp(`^${group} \\d+$`) });
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'true');
      const count = Number(/\d+$/.exec(await chip.innerText())?.[0]);
      await expect(rows(page)).toHaveCount(count);
      // The group alone, for a question with no text in the other language.
      await expect(
        rows(page).locator('.rows__meta', { hasText: new RegExp(`^${group}( · |$)`) }),
      ).toHaveCount(count);
      total += count;
    }
    expect(total).toBe(all);
    expect(await overflows(page)).toBe(false);
    expect(errors).toEqual([]);
  });

  test(`AC20 moves a question inside its group, turns one off, asks before it leaves and puts them back, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const { errors, saves } = watch(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    await openFaq(page);
    const [first = '', second = '', ...rest] = await questions(page);
    const down = button(page, `Chuyển câu ${first} xuống`);
    const shown = page.getByRole('switch', { name: `Hiện câu hỏi ${first} trên web` });

    await expect(button(page, `Chuyển câu ${first} lên`)).toHaveAttribute('aria-disabled', 'true');
    // With the keyboard: the button keeps the focus once its question has moved.
    await down.press('Enter');
    expect(await questions(page)).toEqual([second, first, ...rest]);
    await expect(down).toBeFocused();
    await expect(
      page.getByText(new RegExp(`vị trí 2 trên \\d+ trong nhóm ${GROUPS[0]}\\.$`)),
    ).toHaveCount(1);
    await shown.click();
    await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();

    await page.getByRole('main').getByRole('link', { name: 'Trang', exact: true }).click();
    const question = page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
    await button(question, 'Ở lại').click();
    await expect(shown).not.toBeChecked();
    await button(page, 'Hủy thay đổi').click();

    expect(await questions(page)).toEqual([first, second, ...rest]);
    await expect(shown).toBeChecked();
    await expect(page.getByText('Có thay đổi chưa lưu')).toHaveCount(0);
    expect(errors).toEqual([]);
    expect(saves).toEqual([]);
  });

  test(`AC21 refuses a question with no group, no English text, half a language or a wrong link, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const { errors, saves } = watch(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    await openFaq(page);
    await button(page, 'Thêm câu hỏi').click();
    const dialog = dialogOf(page, 'Thêm câu hỏi');
    const group = dialog.getByRole('combobox', { name: 'Nhóm' });
    const question = dialog.getByRole('textbox', { name: 'Câu hỏi' });
    const answer = dialog.getByRole('textbox', { name: 'Trả lời' });
    await expect(group).toBeFocused();

    await button(dialog, 'Lưu').click();
    await expect(dialog.getByText('Chọn một nhóm.')).toBeVisible();
    await expect(dialog.getByText('Điền câu hỏi tiếng Anh.')).toBeVisible();
    await expect(dialog.getByText('Điền câu trả lời tiếng Anh.')).toBeVisible();
    await expect(group).toBeFocused();

    await group.selectOption({ label: 'Đón sân bay' });
    await question.fill('Can I bring a surfboard?');
    await answer.fill('Yes, see [our cars](ftp://example.com).');
    await dialog.getByRole('tab', { name: /^Français/ }).click();
    await question.fill('Une planche de surf ?');
    await button(dialog, 'Lưu').click();

    // Back to the first wrong field, in the English tab.
    await expect(answer).toBeFocused();
    await expect(dialog.getByText('Link chỉ nhận /đường-dẫn, https:// hay mailto:.')).toBeVisible();
    await dialog.getByRole('tab', { name: /^Français, .*có lỗi$/ }).click();
    await expect(
      dialog.getByText('Điền cả câu hỏi và câu trả lời, hoặc để trống cả hai.').first(),
    ).toBeVisible();

    await page.keyboard.press('Escape');
    const discard = page.getByRole('alertdialog', { name: 'Bỏ thay đổi?' });
    await button(discard, 'Bỏ thay đổi').click();
    await expect(dialog).toHaveCount(0);
    await expect(button(page, 'Thêm câu hỏi')).toBeFocused();
    expect(errors).toEqual([]);
    expect(saves).toEqual([]);
  });
}

test('AC21 a delete that is not confirmed keeps the question, and the keyboard stays in the dialog', async ({
  page,
  baseURL,
}) => {
  const { saves } = watch(page);
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await openFaq(page);
  const before = await questions(page);
  const edit = button(page, `Sửa câu hỏi ${before[0] ?? ''}`);
  await edit.click();
  const dialog = dialogOf(page, 'Sửa câu hỏi');
  await expect(dialog.getByRole('combobox', { name: 'Nhóm' })).toBeFocused();

  // Tab goes round the dialog: from its last button to its first.
  await button(dialog, 'Lưu').focus();
  await page.keyboard.press('Tab');
  await expect(button(dialog, 'Đóng')).toBeFocused();

  await button(dialog, 'Xóa câu hỏi').click();
  const question = page.getByRole('alertdialog', { name: 'Xóa câu hỏi này?' });
  await expect(button(question, 'Hủy')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(question).toHaveCount(0);
  await expect(dialog).toBeVisible();

  await button(dialog, 'Hủy').click();
  await expect(edit).toBeFocused();
  await page.reload();
  await expect(list(page)).toBeVisible();
  expect(await questions(page)).toEqual(before);
  expect(saves).toEqual([]);
});

for (const [theme, mode] of [
  ['default', 'light'],
  ['default', 'dark'],
  ['christmas', 'light'],
] as const) {
  test(`AC27 axe finds no violation on the list, the dialog, its errors and its questions, theme ${theme}, ${mode}`, async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    await page.route('**/api/v1/site-settings', async (route) => {
      const response = await route.fetch();
      const settings = (await response.json()) as Record<string, unknown>;
      await route.fulfill({ response, json: { ...settings, holidayTheme: theme } });
    });
    await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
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
        await openFaq(page);
        await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
        expect(await violations()).toEqual([]);

        await rows(page).first().getByRole('switch').click();
        await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();
        expect(await violations()).toEqual([]);
        await button(page, 'Hủy thay đổi').click();

        await rows(page)
          .first()
          .getByRole('button', { name: /^Sửa câu hỏi / })
          .click();
        const dialog = dialogOf(page, 'Sửa câu hỏi');
        await expect(dialog).toBeVisible();
        expect(await violations()).toEqual([]);

        await dialog.getByRole('textbox', { name: 'Trả lời' }).fill('');
        await button(dialog, 'Lưu').click();
        await expect(dialog.getByText('Điền câu trả lời tiếng Anh.')).toBeVisible();
        expect(await violations()).toEqual([]);

        await button(dialog, 'Xóa câu hỏi').click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        expect(await violations()).toEqual([]);
      });
    }
  });
}

test('AC30 the api refuses the list and a save with no account of the admin', async ({ page }) => {
  // No Authorization header: the account of the admin is in the memory of its page alone.
  const answers = [
    await page.request.get('/api/v1/admin/faq-items'),
    await page.request.post('/api/v1/admin/faq-items', { data: {} }),
    await page.request.put('/api/v1/admin/faq-list', { data: { items: [] } }),
  ];

  expect(answers.map((answer) => answer.status())).toEqual([401, 401, 401]);
});

test('AC30 says that the account has no right when a save gets 403, and keeps the change', async ({
  page,
  baseURL,
}) => {
  await page.route(FAQ_API, (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({ status: 403, json: { status: 403, code: 'ACCESS_DENIED' } })
      : route.fallback(),
  );
  await signIn(page, baseURL);
  await openFaq(page);
  const shown = rows(page).first().getByRole('switch');
  await shown.click();
  await button(page, 'Lưu').click();

  await expect(page.getByRole('alert')).toHaveText('Tài khoản này không có quyền sửa câu hỏi.');
  await expect(shown).not.toBeChecked();
});

test('AC30 opens the No access page when the list gets 403', async ({ page, baseURL }) => {
  await page.route(FAQ_API, (route) =>
    route.fulfill({ status: 403, json: { status: 403, code: 'ACCESS_DENIED' } }),
  );
  await signIn(page, baseURL);
  await page.goto('/pages/faq');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Không có quyền', {
    timeout: FIRST_VISIT_MS,
  });
});
