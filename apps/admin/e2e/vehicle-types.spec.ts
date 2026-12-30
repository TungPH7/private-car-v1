import { expect, type Locator, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { type FilePayload, photoPng, tooWidePng, webp } from './support/images';
import { signIn } from './support/sign-in';

// The vehicle types in the admin (Story PCAR-182, ADM-FLT01 and ADM-FLT02 of docs/specs/PCAR-154/design.md): the list of
// the two vehicle types, and the form of one of them, on a desktop and on a phone. These tests save nothing: a save is
// tested through the admin and the web, in e2e/vehicle-type.spec.ts, with the save of a second tab, and the texts and
// the targets of each tab on a phone. The admin speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
/** The first visit of a page waits for the dev server to build it. */
const FIRST_VISIT_MS = 20_000;
/** Whether the focus is on "Lưu", the button that submits the form. */
const SAVE_IS_FOCUSED = "document.activeElement?.matches('.save-bar [type=submit]') ?? false";
const API_PATH = '**/api/v1/admin/vehicle-types/seat-4';

const CARS = [
  { code: 'seat-4', name: 'Xe 4 chỗ', edit: 'Sửa xe 4 chỗ', passengers: 3 },
  { code: 'seat-7', name: 'Xe 7 chỗ', edit: 'Sửa xe 7 chỗ', passengers: 6 },
] as const;
const LANGUAGES = [/^English/, /^Tiếng Việt/, /^한국어/, /^中文/, /^日本語/, /^Français/] as const;
const AMENITIES = [
  'Điều hòa',
  'Nước uống',
  'Sạc điện thoại',
  'Wi-Fi',
  'Ghế trẻ em khi đặt trước',
] as const;
const MODEL = 'Mẫu xe';
const LARGE_SUITCASES = 'Vali lớn';
const SMALL_BAGS = 'Túi nhỏ';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

function field(page: Page, name: string): Locator {
  return page.getByRole('textbox', { name, exact: true });
}

function button(page: Page, name: string): Locator {
  return page.getByRole('button', { name, exact: true });
}

/** Opens the form of a car, with its photo: the seed of Development gives both cars one. */
async function openForm(page: Page, code: string): Promise<void> {
  await page.goto(`/fleet/cars/${code}`);
  await expect(page.getByRole('tab')).toHaveCount(LANGUAGES.length, { timeout: FIRST_VISIT_MS });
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

for (const viewport of [DESKTOP, PHONE]) {
  test(`AC12 opens "Đội xe" from the Content group of the sidebar: two cars with their photo, model, passengers, luggage and languages, at ${viewport.width} px`, async ({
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
    await content.getByRole('link', { name: 'Đội xe' }).click();

    await expect(page).toHaveURL(/\/fleet$/, { timeout: FIRST_VISIT_MS });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đội xe');
    await expect(
      page
        .getByRole('navigation', { name: 'Đội xe' })
        .getByRole('link', { name: 'Loại xe, 2 loại xe' }),
    ).toHaveAttribute('aria-current', 'page');
    const rows = page.locator('main tbody tr');
    await expect(rows).toHaveCount(CARS.length);
    await expect
      .poll(() =>
        page.evaluate<number>(
          "[...document.querySelectorAll('main tbody img.thumb')].filter((photo) => photo.naturalWidth > 0).length",
        ),
      )
      .toBe(CARS.length);
    for (const [index, { code, name, passengers }] of CARS.entries()) {
      const row = rows.nth(index);
      await expect(row).toContainText(name);
      await expect(row).toContainText(code);
      await expect(row.locator('[lang="en"]')).toHaveText(/\S/);
      if (viewport === PHONE)
        await expect(
          row.getByText(new RegExp(`^${passengers} khách, \\d vali lớn, \\d túi nhỏ$`)),
        ).toBeVisible();
      else {
        await expect(
          row.getByRole('cell', { name: String(passengers), exact: true }),
        ).toBeVisible();
        await expect(row.getByText(/^\d \/ \d$/)).toBeVisible();
      }
      await expect(row.getByRole('img', { name: /^Đã có mẫu xe: English/ })).toBeVisible();
    }
    expect(await overflows(page)).toBe(false);

    await page.getByRole('link', { name: CARS[1].edit }).click();
    await expect(page).toHaveURL(/\/fleet\/cars\/seat-7$/, { timeout: FIRST_VISIT_MS });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Xe 7 chỗ');
    await expect(page.getByRole('tab')).toHaveCount(LANGUAGES.length);
    for (const amenity of AMENITIES)
      await expect(page.getByRole('checkbox', { name: amenity, exact: true })).toBeVisible();
    await expect(field(page, 'Khách tối đa')).toHaveValue('6');
    await expect(page.getByRole('link', { name: /^Xem trên web: Xe 7 chỗ/ })).toHaveAttribute(
      'href',
      /\/en\/cars#seat-7$/,
    );
    expect(await overflows(page)).toBe(false);
    expect(errors).toEqual([]);
  });

  test(`AC12 asks before it leaves a change, and "Hủy thay đổi" puts the saved car back, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const { errors, saves } = watch(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    await openForm(page, 'seat-4');
    const model = await field(page, MODEL).inputValue();
    const bags = await field(page, LARGE_SUITCASES).inputValue();
    const wifi = page.getByRole('checkbox', { name: 'Wi-Fi', exact: true });
    const hadWifi = await wifi.isChecked();

    await field(page, MODEL).fill('Changed');
    await field(page, LARGE_SUITCASES).fill('9');
    await wifi.setChecked(!hadWifi);
    await expect(page.getByText('Có thay đổi chưa lưu', { exact: true })).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: 'Đội xe', exact: true }).click();
    const question = page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
    await question.getByRole('button', { name: 'Ở lại' }).click();
    await expect(field(page, MODEL)).toHaveValue('Changed');
    await button(page, 'Hủy thay đổi').click();

    await expect(field(page, MODEL)).toHaveValue(model);
    await expect(field(page, LARGE_SUITCASES)).toHaveValue(bags);
    await expect(wifi).toBeChecked({ checked: hadWifi });
    await expect(page.getByText('Có thay đổi chưa lưu', { exact: true })).toHaveCount(0);
    await expect(button(page, 'Lưu')).toBeFocused();
    expect(errors).toEqual([]);
    expect(saves).toEqual([]);
  });
}

test('AC13 refuses an English model left out, a model too long and luggage out of 0 to 9, and saves nothing', async ({
  page,
  baseURL,
}) => {
  const { saves } = watch(page);
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await openForm(page, 'seat-4');

  await field(page, MODEL).fill('');
  await page.getByRole('tab', { name: /^Français/ }).click();
  await field(page, MODEL).fill('a'.repeat(121));
  await field(page, LARGE_SUITCASES).fill('10');
  await field(page, SMALL_BAGS).fill('1.5');
  await button(page, 'Lưu').click();

  const summary = page.getByRole('alert');
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('Có 4 lỗi, chưa lưu.');
  await expect(summary.getByRole('link')).toHaveText([
    'Tiếng Anh, Mẫu xe: Điền mẫu xe tiếng Anh.',
    'Tiếng Pháp, Mẫu xe: Mẫu xe tối đa 120 ký tự.',
    'Vali lớn: Điền số từ 0 đến 9.',
    'Túi nhỏ: Điền số từ 0 đến 9.',
  ]);
  await expect(field(page, LARGE_SUITCASES)).toHaveAttribute('aria-invalid', 'true');
  await expect(field(page, SMALL_BAGS)).toHaveAttribute('aria-invalid', 'true');
  await summary.getByRole('link', { name: /^Tiếng Anh/ }).click();
  await expect(field(page, MODEL)).toBeFocused();
  await expect(field(page, MODEL)).toHaveAttribute('aria-invalid', 'true');
  await page.reload();
  await expect(field(page, MODEL)).not.toHaveValue('');
  expect(saves).toEqual([]);
});

const WRONG_PHOTOS: readonly { what: string; file: FilePayload }[] = [
  { what: 'a WebP', file: webp() },
  { what: 'a picture 10,001 px wide', file: tooWidePng() },
];

for (const { what, file } of WRONG_PHOTOS) {
  test(`AC13 refuses ${what} as the photo, saves nothing until it is gone, and keeps the photo in use`, async ({
    page,
    baseURL,
  }) => {
    const { saves } = watch(page);
    await page.setViewportSize(DESKTOP);
    await signIn(page, baseURL);
    await openForm(page, 'seat-4');

    await page.getByTestId('image-upload-input').setInputFiles(file);
    const photo = page.getByRole('group', { name: 'Ảnh', exact: true });
    await expect(photo.getByRole('alert')).toBeVisible();
    await button(page, 'Lưu').click();
    const summary = page.getByRole('alert').filter({ hasText: 'Có 1 lỗi, chưa lưu.' });
    await expect(summary).toBeFocused();
    await expect(summary.getByRole('link')).toHaveText(/^Ảnh xe: /);
    await button(page, 'Hủy thay đổi').click();

    await expect(summary).toHaveCount(0);
    await expect(button(page, 'Đổi ảnh')).toBeVisible();
    expect(saves).toEqual([]);
  });
}

test('AC13 takes a photo that follows the rules, and saves nothing before "Lưu"', async ({
  page,
  baseURL,
}) => {
  const { errors, saves } = watch(page);
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await openForm(page, 'seat-4');

  const uploaded = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/admin/images'),
  );
  await page.getByTestId('image-upload-input').setInputFiles(photoPng());
  expect((await uploaded).status()).toBe(201);
  await expect(page.getByText('Đang tải ảnh lên…')).toHaveCount(0);
  await expect(page.getByText('Có thay đổi chưa lưu', { exact: true })).toBeVisible();
  await button(page, 'Hủy thay đổi').click();

  await expect(page.getByText('Có thay đổi chưa lưu', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(saves).toEqual([]);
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
        await page.goto('/fleet');
        await expect(page.getByRole('link', { name: /^Sửa xe/ })).toHaveCount(CARS.length);
        await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
        await expect(page.locator('html')).toHaveAttribute('data-holiday', theme);
        expect(await violations()).toEqual([]);

        await openForm(page, 'seat-4');
        expect(await violations()).toEqual([]);
        await field(page, MODEL).fill('');
        await field(page, SMALL_BAGS).fill('');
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
    await openForm(page, 'seat-4');
    expect(await overflows(page)).toBe(false);

    const covered: string[] = [];
    let steps = 0;
    await field(page, MODEL).focus();
    await expect(field(page, MODEL)).toBeFocused();
    // From the model to the button of the save bar, with Tab, as a keyboard goes.
    while (!(await page.evaluate<boolean>(SAVE_IS_FOCUSED))) {
      await page.keyboard.press('Tab');
      steps += 1;
      expect(steps, 'the save bar comes after the fields').toBeLessThan(20);
      const hidden = await page.evaluate<string | null>(`(() => {
        const active = document.activeElement;
        const bar = document.querySelector('.save-bar');
        if (bar.contains(active)) return null;
        const box = active.getBoundingClientRect();
        const middle = document.elementFromPoint(box.left + box.width / 2, box.bottom - 2);
        return bar.contains(middle) || box.bottom > innerHeight ? active.outerHTML : null;
      })()`);
      if (hidden !== null) covered.push(hidden);
    }

    expect(steps).toBeGreaterThan(5);
    expect(covered).toEqual([]);
  });

test('AC20 the api refuses to read or save with no account of the admin, and the car stays as it was', async ({
  page,
  baseURL,
}) => {
  await signIn(page, baseURL);
  await openForm(page, 'seat-4');
  const model = await field(page, MODEL).inputValue();

  // No Authorization header: the account of the admin is in the memory of its page alone.
  const list = await page.request.get('/api/v1/admin/vehicle-types');
  const save = await page.request.put('/api/v1/admin/vehicle-types/seat-4', {
    data: {
      imageId: null,
      models: { en: 'Changed' },
      largeSuitcases: 0,
      smallBags: 0,
      amenities: [],
      version: 0,
    },
  });

  expect(list.status()).toBe(401);
  expect(save.status()).toBe(401);
  await page.reload();
  await expect(field(page, MODEL)).toHaveValue(model);
});

test('AC20 says that the account has no right when the api answers 403, and keeps the text', async ({
  page,
  baseURL,
}) => {
  await page.route(API_PATH, (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({ status: 403, json: { status: 403, code: 'ACCESS_DENIED' } })
      : route.fallback(),
  );
  await signIn(page, baseURL);
  await openForm(page, 'seat-4');

  await field(page, MODEL).fill('Changed');
  await button(page, 'Lưu').click();

  await expect(page.getByRole('alert')).toHaveText('Tài khoản này không có quyền sửa đội xe.');
  await expect(field(page, MODEL)).toHaveValue('Changed');
  await expect(page.getByText('Có thay đổi chưa lưu', { exact: true })).toBeVisible();
});
