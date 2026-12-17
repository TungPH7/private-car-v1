import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { damagedPng, type FilePayload, photoPng, tooWidePng, webp } from './support/images';
import { signIn } from './support/sign-in';

// Epic PCAR-52. The image of a place in the admin (Story PCAR-84, ADM-ROUT04.8 of docs/specs/PCAR-52/design.md): choose
// an image, see it at once, let it upload, then save it with the place (AC35); refuse a WebP before it is sent, and say
// what the api means when it refuses an image too large or damaged, with nothing saved until another image is chosen or
// it is removed (AC41). The admin speaks Vietnamese here, as its owner does. Every image is made in code
// (support/images.ts). The test that saves a place is tagged @local: it writes to the api, and uses a name of its own, as
// no place can be deleted yet (the Story "Xóa địa điểm"). The refused images store nothing.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const SAVED_AT = /^Đã lưu lúc \d{2}:\d{2} · web cập nhật sau vài giây$/;
const TABS = ['English', 'Tiếng Việt', '한국어', '中文', '日本語', 'Français'] as const;
const HINT =
  'JPEG hoặc PNG, tối đa 10 MB. Nên dùng ảnh có cạnh dài khoảng 3.000 px; hệ thống tự thu nhỏ về 2.048 px.';
const TYPE_UNSUPPORTED =
  'Định dạng ảnh không hỗ trợ. Chỉ nhận JPEG và PNG. Hãy lưu lại ảnh dạng JPEG rồi tải lên.';
const DIMENSIONS_TOO_LARGE =
  'Ảnh quá lớn. Hãy thu nhỏ ảnh còn cạnh dài khoảng 3.000 px rồi tải lên.';
const UNREADABLE =
  'Không đọc được ảnh, file có thể bị hỏng. Hãy mở ảnh và lưu lại dạng JPEG rồi tải lên.';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

function imageField(page: Page) {
  return page.getByRole('group', { name: 'Ảnh', exact: true });
}

function preview(page: Page) {
  return imageField(page).getByRole('img', { name: 'Ảnh xem trước' });
}

function errorSummary(page: Page) {
  return page.locator('.alert-summary');
}

async function openNewPlace(page: Page, baseURL: string | undefined) {
  await signIn(page, baseURL);
  await page.goto('/places/new');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thêm địa điểm');
}

/** Picks `file` through Choose image, as the owner does: the button opens the file picker of the browser. */
async function chooseImage(page: Page, file: FilePayload) {
  const chooser = page.waitForEvent('filechooser');
  await imageField(page)
    .getByRole('button', { name: /^(Chọn ảnh|Đổi ảnh)$/ })
    .click();
  await (await chooser).setFiles(file);
}

async function nameEveryLanguage(page: Page, prefix: string) {
  for (const language of TABS) {
    await page.getByRole('tab', { name: new RegExp(`^${language}`) }).click();
    await page
      .getByRole('tabpanel')
      .getByRole('textbox', { name: 'Tên địa điểm' })
      .fill(`${prefix} ${language}`);
  }
}

/** Whether the image has loaded, so the preview shows a picture and not a broken icon. */
async function hasLoaded(page: Page): Promise<boolean> {
  return page.evaluate<boolean>(
    `[...document.querySelectorAll('img[alt="Ảnh xem trước"]')].some((image) => image.complete && image.naturalWidth > 0)`,
  );
}

test('AC35 adds a place with an image: it shows at once from the file, uploads, and stays once saved @local', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = collectErrors(page);
  await openNewPlace(page, baseURL);
  const name = `E2E ảnh ${String(Date.now())}`;
  await expect(imageField(page).getByText('Chưa có ảnh')).toBeVisible();
  await expect(imageField(page).getByText(HINT)).toBeVisible();

  const upload = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/admin/images'),
  );
  await chooseImage(page, photoPng());

  await expect(preview(page)).toHaveAttribute('src', /^blob:/);
  expect((await upload).status()).toBe(201);
  await expect(imageField(page).getByRole('button', { name: 'Đổi ảnh' })).toBeVisible();
  await expect(imageField(page).getByRole('button', { name: 'Xóa ảnh' })).toBeVisible();
  await expect(imageField(page).getByText(HINT)).toBeVisible();
  await expect.poll(() => hasLoaded(page)).toBe(true);
  await page.getByRole('switch', { name: 'Đây là sân bay' }).click();
  await nameEveryLanguage(page, name);
  await page.getByRole('tab', { name: /^Tiếng Việt/ }).click();
  await page
    .getByRole('tabpanel')
    .getByRole('textbox', { name: 'Mô tả ngắn (không bắt buộc)' })
    .fill('Có ảnh.');
  await page.getByRole('button', { name: 'Lưu' }).click();

  await expect(page).toHaveURL(/\/places\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('banner').getByRole('status')).toHaveText(SAVED_AT);
  // The saved image, the JPEG the api made of the PNG, read through the api of the admin.
  await expect(preview(page)).toHaveAttribute('src', /\/api\/v1\/media\/[0-9a-f]{32}\.jpg$/);
  await expect.poll(() => hasLoaded(page)).toBe(true);
  expect((await scanWcag(page)).violations).toEqual([]);

  await page.reload();
  await expect(preview(page)).toHaveAttribute('src', /\/api\/v1\/media\/[0-9a-f]{32}\.jpg$/);
  await expect.poll(() => hasLoaded(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('AC41 refuses a WebP before sending it, and saves nothing until it is removed, at 1440 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewPlace(page, baseURL);
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/admin/'))
      sent.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });

  await chooseImage(page, webp());

  await expect(imageField(page).getByText(TYPE_UNSUPPORTED)).toBeVisible();
  await expect(imageField(page).getByText(HINT)).toBeVisible();
  await expect(preview(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(errorSummary(page).getByRole('link').first()).toHaveText(`Ảnh: ${TYPE_UNSUPPORTED}`);
  expect(sent).toEqual([]);

  await errorSummary(page).getByRole('link').first().click();
  await expect(imageField(page).getByRole('button', { name: 'Chọn ảnh' })).toBeFocused();
  await imageField(page).getByRole('button', { name: 'Xóa ảnh' }).click();
  await expect(imageField(page).getByText(TYPE_UNSUPPORTED)).toHaveCount(0);
  await expect(errorSummary(page).getByRole('link').first()).not.toHaveText(/^Ảnh:/);
});

for (const [what, file, words] of [
  ['an image too large for the api', tooWidePng(), DIMENSIONS_TOO_LARGE],
  ['a damaged image', damagedPng(), UNREADABLE],
] as const) {
  test(`AC41 says what the api means when it refuses ${what}, and saves nothing until another image is chosen`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize(DESKTOP);
    await openNewPlace(page, baseURL);
    const upload = page.waitForResponse((response) =>
      response.url().endsWith('/api/v1/admin/images'),
    );

    await chooseImage(page, file);

    expect((await upload).status()).toBe(400);
    await expect(imageField(page).getByText(words)).toBeVisible();
    await expect(preview(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Lưu' }).click();
    await expect(errorSummary(page).getByRole('link').first()).toHaveText(`Ảnh: ${words}`);

    await chooseImage(page, photoPng());
    await expect(imageField(page).getByText(words)).toHaveCount(0);
    await expect(preview(page)).toHaveAttribute('src', /^blob:/);
    await expect(imageField(page).getByRole('button', { name: 'Đổi ảnh' })).toBeVisible();
  });
}

test('AC41 shows a refused image under the preview on a phone of 390 px, with nothing wider than the screen', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  await openNewPlace(page, baseURL);

  await chooseImage(page, webp());

  const message = imageField(page).getByText(TYPE_UNSUPPORTED);
  await expect(message).toBeVisible();
  const box = await message.boundingBox();
  expect(box === null ? null : box.x + box.width).toBeLessThanOrEqual(PHONE.width);
  expect(
    await page.evaluate<boolean>(
      'document.documentElement.scrollWidth <= document.documentElement.clientWidth',
    ),
  ).toBe(true);
  expect((await scanWcag(page)).violations).toEqual([]);
});
