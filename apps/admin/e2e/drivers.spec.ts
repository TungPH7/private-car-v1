import { expect, type Locator, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { type FilePayload, photoPng, tooWidePng, webp } from './support/images';
import { signIn } from './support/sign-in';

// The drivers in the admin (Story PCAR-183, ADM-FLT03 and ADM-FLT04 of docs/specs/PCAR-154/design.md): the list of every
// driver, and the form of a new or a saved one, on a desktop and on a phone. These tests save nothing: a save is tested
// through the admin and the web, in e2e/driver-edit.spec.ts, with the save of a second tab, and the texts and the
// targets on a phone. The drivers are the three made-up ones of the seed of Development; other tests may have added
// hidden ones after them. The admin speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
/** The first visit of a page waits for the dev server to build it. */
const FIRST_VISIT_MS = 20_000;
/** Whether the focus is on "Lưu", the button that submits the form. */
const SAVE_IS_FOCUSED = "document.activeElement?.matches('.save-bar [type=submit]') ?? false";
const LIST_PATH = '/fleet/drivers';
const NEW_PATH = '/fleet/drivers/new';
const API_PATH = '/api/v1/admin/drivers';

const AN = { id: '01970000-0000-7000-8000-000000001301', name: 'Demo An', since: '2012' };
const BINH = { id: '01970000-0000-7000-8000-000000001302', name: 'Demo Bình', since: '2016' };
const CHI = { id: '01970000-0000-7000-8000-000000001303', name: 'Demo Chi', since: '2019' };
const SEEDED = [AN, BINH, CHI] as const;
const LANGUAGE_COUNT = 6;

const NAME = 'Tên gọi hiện trên web';
const YEAR = 'Lái xe từ năm';
const HIGHLIGHT = 'Câu nổi bật';
const INTRODUCTION = 'Giới thiệu';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

function field(page: Page, name: string): Locator {
  return page.getByRole('textbox', { name, exact: true });
}

function button(page: Page, name: string): Locator {
  return page.getByRole('button', { name, exact: true });
}

const consent = (page: Page) => page.getByRole('checkbox', { name: /^Tài xế đồng ý/ });
const shown = (page: Page) => page.getByRole('switch', { name: 'Hiện trên web', exact: true });
const unsaved = (page: Page) => page.getByText('Có thay đổi chưa lưu', { exact: true });

async function openForm(page: Page, driverId: string): Promise<void> {
  await page.goto(`${LIST_PATH}/${driverId}`);
  await expect(page.getByRole('tab')).toHaveCount(LANGUAGE_COUNT, { timeout: FIRST_VISIT_MS });
}

function overflows(page: Page): Promise<boolean> {
  return page.evaluate<boolean>(
    'document.documentElement.scrollWidth > document.documentElement.clientWidth',
  );
}

/** How many photos of `selector` the browser has decoded: they come with the token, from an object URL. */
function drawnPhotos(page: Page, selector: string): Promise<number> {
  return page.evaluate<number>(
    `[...document.querySelectorAll('${selector}')].filter((photo) => photo.naturalWidth > 0).length`,
  );
}

/** Keeps the errors of the console, and the saves of a driver the page sends. */
function watch(page: Page) {
  const errors: string[] = [];
  const saves: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (request) => {
    if (request.method() !== 'GET' && request.url().includes(API_PATH)) saves.push(request.url());
  });
  return { errors, saves };
}

for (const viewport of [DESKTOP, PHONE]) {
  test(`AC14 the tab "Tài xế" lists every driver with the photo, the languages, the year and the texts, and has no button that deletes one, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const { errors } = watch(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    await page.goto('/fleet');
    const tabs = page.getByRole('navigation', { name: 'Đội xe' });
    await tabs
      .getByRole('link', { name: /^Tài xế, \d+ tài xế$/ })
      .click({ timeout: FIRST_VISIT_MS });

    await expect(page).toHaveURL(/\/fleet\/drivers$/, { timeout: FIRST_VISIT_MS });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đội xe');
    await expect(tabs.getByRole('link', { name: /^Tài xế/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const rows = page.locator('main tbody tr');
    await expect
      .poll(() => drawnPhotos(page, 'main tbody img.thumb'))
      .toBeGreaterThanOrEqual(SEEDED.length);
    for (const [index, { name, since }] of SEEDED.entries()) {
      const row = rows.nth(index);
      await expect(row).toContainText(name);
      await expect(row.getByRole('img', { name: /^Nói được: English/ })).toBeVisible();
      await expect(
        row.getByRole('img', { name: /^Có đủ câu nổi bật và lời giới thiệu: English/ }),
      ).toBeVisible();
      await expect(
        row.getByText(viewport === PHONE ? `Lái từ ${since}` : since, { exact: true }),
      ).toBeVisible();
    }
    await expect(rows.nth(2).getByRole('img', { name: /chưa đủ: 한국어/ })).toBeVisible();
    await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
    expect(await overflows(page)).toBe(false);

    await page.getByRole('link', { name: `Sửa ${BINH.name}`, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${BINH.id}$`), { timeout: FIRST_VISIT_MS });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(BINH.name);
    await expect(field(page, NAME)).toHaveValue(BINH.name);
    await expect.poll(() => drawnPhotos(page, '.upload__image')).toBe(1);
    await expect(page.getByRole('button', { name: /xóa/i })).toHaveCount(0);
    expect(await overflows(page)).toBe(false);
    expect(errors).toEqual([]);
  });

  test(`AC15 asks before it leaves a change, and "Hủy thay đổi" puts the saved driver back, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const { errors, saves } = watch(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    await openForm(page, AN.id);

    await field(page, NAME).fill('Demo Changed');
    await page.getByRole('checkbox', { name: '日本語', exact: true }).check();
    await consent(page).uncheck();
    await expect(shown(page)).not.toBeChecked();
    await expect(
      page.getByText('Đã chuyển sang ẩn vì tài xế không còn đồng ý.', { exact: true }),
    ).toBeVisible();
    await expect(unsaved(page)).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: 'Tài xế', exact: true }).click();
    const question = page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
    await question.getByRole('button', { name: 'Ở lại' }).click();
    await expect(field(page, NAME)).toHaveValue('Demo Changed');
    await button(page, 'Hủy thay đổi').click();

    await expect(field(page, NAME)).toHaveValue(AN.name);
    await expect(page.getByRole('checkbox', { name: '日本語', exact: true })).not.toBeChecked();
    await expect(consent(page)).toBeChecked();
    await expect(shown(page)).toBeChecked();
    await expect(unsaved(page)).toHaveCount(0);
    await expect(button(page, 'Lưu')).toBeFocused();
    expect(errors).toEqual([]);
    expect(saves).toEqual([]);
  });
}

test('AC15 names every condition a new driver misses to be shown, at its field, and saves nothing', async ({
  page,
  baseURL,
}) => {
  const { saves } = watch(page);
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await openForm(page, 'new');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thêm tài xế');
  await expect(shown(page)).not.toBeChecked();

  await field(page, NAME).fill('Demo New');
  await shown(page).click();
  await button(page, 'Lưu').click();

  const summary = page.getByRole('alert');
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('Có 7 lỗi, chưa lưu.');
  await expect(summary.getByRole('link')).toHaveText([
    'Ảnh chân dung: Thêm ảnh trước khi hiện trên web.',
    'Lái xe từ năm: Điền năm bắt đầu lái.',
    'Sống ở: Chọn nơi sống.',
    'Nói được: Chọn ít nhất một ngôn ngữ.',
    'Ô đồng ý: Cần tài xế đồng ý trước khi hiện trên web.',
    'Tiếng Anh, Câu nổi bật: Điền câu nổi bật tiếng Anh.',
    'Tiếng Anh, Giới thiệu: Điền lời giới thiệu tiếng Anh.',
  ]);
  await summary.getByRole('link', { name: /^Ảnh chân dung/ }).click();
  await expect(button(page, 'Chọn ảnh')).toBeFocused();
  await summary.getByRole('link', { name: /^Ô đồng ý/ }).click();
  await expect(consent(page)).toBeFocused();
  await expect(consent(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/fleet\/drivers\/new/);
  expect(saves).toEqual([]);
});

test('AC16 refuses a digit in the name, a year too early, texts too long and a phone number, and saves nothing', async ({
  page,
  baseURL,
}) => {
  const { saves } = watch(page);
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await openForm(page, AN.id);

  await field(page, NAME).fill('Demo 2');
  await field(page, YEAR).fill('1959');
  await field(page, HIGHLIGHT).fill('a'.repeat(141));
  await field(page, INTRODUCTION).fill('Call me: 090 123 4567.');
  await page.getByRole('tab', { name: /^Français/ }).click();
  await field(page, INTRODUCTION).fill('a'.repeat(601));
  await button(page, 'Lưu').click();

  const summary = page.getByRole('alert');
  await expect(summary).toBeFocused();
  await expect(summary.getByRole('link')).toHaveText([
    'Tên gọi hiện trên web: Tên gọi không được có chữ số.',
    /^Lái xe từ năm: Điền năm từ 1960 đến 20\d\d\.$/,
    'Tiếng Anh, Câu nổi bật: Câu nổi bật tối đa 140 ký tự.',
    'Tiếng Anh, Giới thiệu: Không ghi số điện thoại.',
    'Tiếng Pháp, Giới thiệu: Lời giới thiệu tối đa 600 ký tự.',
  ]);
  await summary.getByRole('link', { name: /^Tiếng Anh, Câu nổi bật/ }).click();
  await expect(field(page, HIGHLIGHT)).toBeFocused();
  await expect(field(page, HIGHLIGHT)).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('141 / 140 · Quá dài', { exact: true })).toBeVisible();
  await field(page, NAME).fill(' ');
  await expect(summary.getByRole('link').first()).toHaveText(
    'Tên gọi hiện trên web: Điền tên gọi.',
  );
  await page.reload();
  await expect(field(page, NAME)).toHaveValue(AN.name);
  expect(saves).toEqual([]);
});

const WRONG_PHOTOS: readonly { what: string; file: FilePayload }[] = [
  { what: 'a WebP', file: webp() },
  { what: 'a picture 10,001 px wide', file: tooWidePng() },
];

for (const { what, file } of WRONG_PHOTOS) {
  test(`AC16 refuses ${what} as the portrait, saves nothing until it is gone, and keeps the photo in use`, async ({
    page,
    baseURL,
  }) => {
    const { saves } = watch(page);
    await page.setViewportSize(DESKTOP);
    await signIn(page, baseURL);
    await openForm(page, AN.id);

    await page.getByTestId('image-upload-input').setInputFiles(file);
    const photo = page.getByRole('group', { name: 'Ảnh chân dung', exact: true });
    await expect(photo.getByRole('alert')).toBeVisible();
    await expect.poll(() => drawnPhotos(page, '.upload__image')).toBe(1);
    await button(page, 'Lưu').click();
    const summary = page.getByRole('alert').filter({ hasText: 'Có 1 lỗi, chưa lưu.' });
    await expect(summary).toBeFocused();
    await expect(summary.getByRole('link')).toHaveText(/^Ảnh chân dung: /);
    await button(page, 'Hủy thay đổi').click();

    await expect(summary).toHaveCount(0);
    await expect(button(page, 'Đổi ảnh')).toBeVisible();
    expect(saves).toEqual([]);
  });
}

test('AC16 takes a portrait that follows the rules, and saves nothing before "Lưu"', async ({
  page,
  baseURL,
}) => {
  const { errors, saves } = watch(page);
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await openForm(page, AN.id);

  const uploaded = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/admin/driver-photos'),
  );
  await page.getByTestId('image-upload-input').setInputFiles(photoPng('demo.png', 800, 1000));
  expect((await uploaded).status()).toBe(201);
  await expect(page.getByText('Đang tải ảnh lên…')).toHaveCount(0);
  await expect(unsaved(page)).toBeVisible();
  await button(page, 'Hủy thay đổi').click();

  await expect(unsaved(page)).toHaveCount(0);
  await expect.poll(() => drawnPhotos(page, '.upload__image')).toBe(1);
  expect(errors).toEqual([]);
  expect(saves).toEqual([]);
});

test('AC15 an id of no driver, or no id at all, shows the Not found page', async ({
  page,
  baseURL,
}) => {
  await signIn(page, baseURL);
  for (const id of ['01970000-0000-7000-8000-00000000dead', 'nobody']) {
    await page.goto(`${LIST_PATH}/${id}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Không tìm thấy trang', {
      timeout: FIRST_VISIT_MS,
    });
  }
});

for (const [theme, mode] of [
  ['default', 'light'],
  ['default', 'dark'],
  ['christmas', 'light'],
] as const) {
  test(`AC18 axe finds no violation on the list, the form and its errors, theme ${theme}, ${mode}`, async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    await page.route('**/api/v1/site-settings', async (route) => {
      const response = await route.fetch();
      const settings = (await response.json()) as Record<string, unknown>;
      await route.fulfill({ response, json: { ...settings, holidayTheme: theme } });
    });
    // One driver of the list with nothing yet, for the line of what is missing.
    await page.route(`**${API_PATH}`, async (route) => {
      const response = await route.fetch();
      const { drivers } = (await response.json()) as { drivers: Record<string, unknown>[] };
      const bare = {
        ...drivers[0],
        id: 'bare',
        photo: null,
        languages: [],
        drivingSince: null,
        isVisible: false,
        missingToShow: ['consent', 'photo', 'drivingSince', 'homePlace', 'languages'],
      };
      await route.fulfill({ response, json: { drivers: [...drivers.slice(0, 3), bare] } });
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
        await page.goto(LIST_PATH);
        await expect(page.getByText(/^Còn thiếu: đồng ý, ảnh/)).toBeVisible({
          timeout: FIRST_VISIT_MS,
        });
        await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
        await expect(page.locator('html')).toHaveAttribute('data-holiday', theme);
        expect(await violations()).toEqual([]);

        await openForm(page, AN.id);
        await consent(page).uncheck();
        expect(await violations()).toEqual([]);
        await button(page, 'Hủy thay đổi').click();

        await page.goto(NEW_PATH);
        await shown(page).click();
        await button(page, 'Lưu').click();
        await expect(page.getByRole('alert')).toBeFocused();
        expect(await violations()).toEqual([]);
        await button(page, 'Hủy thay đổi').click();
      });
    }
  });
}

for (const { what, height } of [
  { what: 'a small phone', height: 568 },
  { what: 'a page zoomed to 400%', height: 256 },
])
  test(`AC18 the save bar never covers the focused control at 320 px, on ${what}`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 320, height });
    await signIn(page, baseURL);
    await openForm(page, AN.id);
    expect(await overflows(page)).toBe(false);

    const covered: string[] = [];
    let steps = 0;
    await field(page, NAME).focus();
    await expect(field(page, NAME)).toBeFocused();
    // From the name to the button of the save bar, with Tab, as a keyboard goes.
    while (!(await page.evaluate<boolean>(SAVE_IS_FOCUSED))) {
      await page.keyboard.press('Tab');
      steps += 1;
      expect(steps, 'the save bar comes after the fields').toBeLessThan(25);
      // A text taller than the window cannot be seen whole: the line of its caret, at its start, is what counts.
      const hidden = await page.evaluate<string | null>(`(() => {
        const active = document.activeElement;
        const bar = document.querySelector('.save-bar');
        if (bar.contains(active)) return null;
        const box = active.getBoundingClientRect();
        const foot = active.matches('textarea') ? Math.min(box.bottom, box.top + 32) : box.bottom;
        const middle = document.elementFromPoint(box.left + box.width / 2, foot - 2);
        return bar.contains(middle) || foot > innerHeight ? active.outerHTML : null;
      })()`);
      if (hidden !== null) covered.push(hidden);
    }

    expect(steps).toBeGreaterThan(10);
    expect(covered).toEqual([]);
  });

test('AC20 the api refuses to read or save with no account of the admin, and the driver stays as it was', async ({
  page,
  baseURL,
}) => {
  await signIn(page, baseURL);
  await openForm(page, CHI.id);

  // No Authorization header: the account of the admin is in the memory of its page alone.
  const list = await page.request.get(API_PATH);
  const save = await page.request.put(`${API_PATH}/${CHI.id}`, {
    data: { firstName: 'Demo Changed', version: 0 },
  });
  const add = await page.request.post(API_PATH, { data: { firstName: 'Demo Added' } });

  expect(list.status()).toBe(401);
  expect(save.status()).toBe(401);
  expect(add.status()).toBe(401);
  await page.reload();
  await expect(field(page, NAME)).toHaveValue(CHI.name);
});

test('AC20 says that the account has no right when the api answers 403, and keeps the text', async ({
  page,
  baseURL,
}) => {
  await page.route(`**${API_PATH}/${AN.id}`, (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({ status: 403, json: { status: 403, code: 'ACCESS_DENIED' } })
      : route.fallback(),
  );
  await signIn(page, baseURL);
  await openForm(page, AN.id);

  await field(page, NAME).fill('Demo Changed');
  await button(page, 'Lưu').click();

  await expect(page.getByRole('alert')).toHaveText('Tài khoản này không có quyền sửa đội xe.');
  await expect(field(page, NAME)).toHaveValue('Demo Changed');
  await expect(unsaved(page)).toBeVisible();
});
