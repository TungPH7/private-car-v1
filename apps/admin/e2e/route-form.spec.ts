import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { type FilePayload, webp } from './support/images';
import { signIn } from './support/sign-in';

// Epic PCAR-52. The form of a route in the admin (Story PCAR-91, ADM-ROUT02 of docs/specs/PCAR-52/design.md): opened from
// "Thêm tuyến" and from the name of a route on the Routes page (ADM-ROUT01.4, .8), its cards at 1440 px and 390 px, and
// the checks that save nothing (AC41). The admin speaks Vietnamese here, as its owner does. Only the test of a slug taken
// sends a save, which the api refuses, so it is tagged @local. A route saved through both apps, with the web, is
// e2e/route-edit.spec.ts.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
/** The seed of Development (R__seed_dev_routes.sql of the api), in Vietnamese. */
const SEED_ROUTE = 'Huế → Hội An';
const SEED_ROUTE_ID = '01970000-0000-7000-8000-000000000203';
const SEED_SLUG = 'da-nang-to-hoi-an';
const TYPE_UNSUPPORTED =
  'Định dạng ảnh không hỗ trợ. Chỉ nhận JPEG và PNG. Hãy lưu lại ảnh dạng JPEG rồi tải lên.';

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

/** The admin requests the page sends from now on, as "POST /api/v1/admin/routes". */
function collectWrites(page: Page): string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' && request.url().includes('/api/v1/admin/'))
      sent.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  return sent;
}

async function openNewRoute(page: Page, baseURL: string | undefined) {
  await signIn(page, baseURL);
  await page.goto('/routes');
  await page.getByRole('link', { name: 'Thêm tuyến' }).click();
  await expect(page).toHaveURL(/\/routes\/new$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thêm tuyến');
  await expect(page.getByRole('button', { name: 'Lưu' })).toBeVisible();
}

function panel(page: Page) {
  return page.getByRole('tabpanel');
}

function errorSummary(page: Page) {
  return page.locator('.alert-summary');
}

/** Sân bay Đà Nẵng → Hội An, 35 km in 50 minutes: the general card of a route that may be saved. */
async function fillGeneral(page: Page) {
  await page.getByRole('combobox', { name: 'Điểm đi' }).selectOption({ label: 'Sân bay Đà Nẵng' });
  await page.getByRole('combobox', { name: 'Điểm đến' }).selectOption({ label: 'Hội An' });
  await page.getByRole('textbox', { name: 'Quãng đường, km' }).fill('35');
  await page.getByRole('textbox', { name: 'Thời gian, phút' }).fill('50');
}

async function chooseImage(page: Page, file: FilePayload) {
  const chooser = page.waitForEvent('filechooser');
  await page
    .getByRole('region', { name: 'Ảnh bìa' })
    .getByRole('button', { name: /^(Chọn ảnh|Đổi ảnh)$/ })
    .click();
  await (await chooser).setFiles(file);
}

test('AC40 opens the empty form of a new route from "Thêm tuyến": hidden, every language a Draft, at 1440 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = collectErrors(page);
  await openNewRoute(page, baseURL);

  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Thông tin chung',
    'Ảnh bìa',
    'Điểm dừng',
    'Nội dung theo ngôn ngữ',
  ]);
  await expect(page.getByRole('switch', { name: 'Hiện trên web' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await expect(page.getByRole('tab', { name: 'English, Nháp' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(panel(page)).toHaveAttribute('lang', 'en');
  await expect(panel(page).getByText('/en/routes/')).toBeVisible();
  // ADM-ROUT01.1: the parent item of the sidebar stays current on its child page.
  await expect(
    page
      .getByRole('complementary', { name: 'Điều hướng quản trị' })
      .getByRole('link', { name: 'Tuyến xe' }),
  ).toHaveAttribute('aria-current', 'true');
  expect((await scanWcag(page)).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('lays the general card in two columns at 1440 px, the origin beside the destination', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewRoute(page, baseURL);

  const origin = (await page.getByRole('combobox', { name: 'Điểm đi' }).boundingBox())!;
  const destination = (await page.getByRole('combobox', { name: 'Điểm đến' }).boundingBox())!;
  expect(Math.abs(origin.y - destination.y)).toBeLessThan(2);
  expect(destination.x).toBeGreaterThan(origin.x + origin.width);
  const seat4 = (await page.getByRole('textbox', { name: 'Giá xe 4 chỗ, đồng' }).boundingBox())!;
  const seat7 = (await page.getByRole('textbox', { name: 'Giá xe 7 chỗ, đồng' }).boundingBox())!;
  expect(Math.abs(seat4.y - seat7.y)).toBeLessThan(2);
});

test('stacks the form in one column on a phone of 390 px, Save as wide as the form, nothing wider than the screen', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  const errors = collectErrors(page);
  await openNewRoute(page, baseURL);

  const origin = (await page.getByRole('combobox', { name: 'Điểm đi' }).boundingBox())!;
  const destination = (await page.getByRole('combobox', { name: 'Điểm đến' }).boundingBox())!;
  expect(destination.y).toBeGreaterThan(origin.y + origin.height);
  const save = (await page.getByRole('button', { name: 'Lưu' }).boundingBox())!;
  const card = (await page.getByRole('region', { name: 'Thông tin chung' }).boundingBox())!;
  expect(Math.abs(save.width - card.width)).toBeLessThanOrEqual(1);
  expect(
    await page.evaluate<boolean>(
      'document.documentElement.scrollWidth <= document.documentElement.clientWidth',
    ),
  ).toBe(true);
  expect((await scanWcag(page)).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('AC41 saves nothing without the places, the distance and the duration, and focuses the summary', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewRoute(page, baseURL);
  const sent = collectWrites(page);

  await page.getByRole('button', { name: 'Lưu' }).click();

  await expect(errorSummary(page)).toBeFocused();
  await expect(errorSummary(page)).toContainText('Có 4 lỗi, chưa lưu.');
  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Điểm đi: Chọn điểm đi.',
    'Điểm đến: Chọn điểm đến.',
    'Quãng đường: Nhập quãng đường bằng km.',
    'Thời gian: Nhập thời gian bằng phút.',
  ]);
  await errorSummary(page)
    .getByRole('link', { name: /^Thời gian/ })
    .click();
  const duration = page.getByRole('textbox', { name: 'Thời gian, phút' });
  await expect(duration).toBeFocused();
  await expect(duration).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/routes\/new$/);
  expect(sent).toEqual([]);
});

test('AC41 saves nothing with a destination equal to its origin, a price out of bounds, or a visible route with no price', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewRoute(page, baseURL);
  const sent = collectWrites(page);
  await fillGeneral(page);
  await page.getByRole('combobox', { name: 'Điểm đến' }).selectOption({ label: 'Sân bay Đà Nẵng' });
  await page.getByRole('textbox', { name: 'Giá xe 4 chỗ, đồng' }).fill('999');
  await page.getByRole('switch', { name: 'Hiện trên web' }).click();

  await page.getByRole('button', { name: 'Lưu' }).click();

  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Điểm đến: Điểm đến phải khác điểm đi.',
    'Giá xe 4 chỗ: Nhập giá từ 1.000 đến 100.000.000 ₫.',
  ]);
  // A price typed wrong is wrong on its own field; with no price at all, the switch says so.
  await page.getByRole('textbox', { name: 'Giá xe 4 chỗ, đồng' }).fill('');
  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Điểm đến: Điểm đến phải khác điểm đi.',
    'Hiện trên web: Tuyến Hiện cần ít nhất một giá.',
  ]);
  expect(sent).toEqual([]);
});

test('AC41 reads a price written "1.200.000" or "1,200,000", and writes it "1.200.000" once the field is left', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewRoute(page, baseURL);
  const price = page.getByRole('textbox', { name: 'Giá xe 7 chỗ, đồng' });

  for (const text of ['1200000', '1,200,000', '1.200.000']) {
    await price.fill(text);
    await price.blur();
    await expect(price).toHaveValue('1.200.000');
  }
});

test('AC41 asks a Published translation for its slug, name, title and meta description, and refuses a slug with capitals', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewRoute(page, baseURL);
  const sent = collectWrites(page);
  await fillGeneral(page);
  await page.getByRole('tab', { name: /^Tiếng Việt/ }).click();
  await panel(page).getByRole('button', { name: 'Đã đăng' }).click();
  await page.getByRole('tab', { name: /^Français/ }).click();
  await panel(page).getByRole('textbox', { name: 'Slug' }).fill('Aeroport-Da-Nang');

  await page.getByRole('button', { name: 'Lưu' }).click();

  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Tiếng Việt, Slug: Nhập slug.',
    'Tiếng Việt, Tên tuyến (tiêu đề H1 của trang): Nhập tên tuyến.',
    'Tiếng Việt, Title (hiện trên Google): Nhập title.',
    'Tiếng Việt, Meta description: Nhập meta description.',
    'Tiếng Pháp, Slug: Slug chỉ có chữ thường không dấu, số và gạch ngang.',
  ]);
  await expect(page.getByRole('tab', { name: 'Tiếng Việt, Đã đăng, có lỗi' })).toBeVisible();
  await errorSummary(page)
    .getByRole('link', { name: /^Tiếng Việt, Meta description/ })
    .click();
  await expect(page.getByRole('tab', { name: /^Tiếng Việt/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(panel(page).getByRole('textbox', { name: 'Meta description' })).toBeFocused();
  expect(sent).toEqual([]);
});

test('AC41 refuses a WebP cover before sending it, and saves nothing until it is removed', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewRoute(page, baseURL);
  const sent = collectWrites(page);
  await fillGeneral(page);

  await chooseImage(page, webp());

  await expect(page.getByText(TYPE_UNSUPPORTED)).toBeVisible();
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(errorSummary(page).getByRole('link')).toHaveText([`Ảnh bìa: ${TYPE_UNSUPPORTED}`]);
  expect(sent).toEqual([]);
});

test('counts the characters of the title against 42, and says "Quá dài" past it', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewRoute(page, baseURL);

  await panel(page)
    .getByRole('textbox', { name: 'Title (hiện trên Google)' })
    .fill('Da Nang Airport to Hoi An Private Transfer by Car');

  await expect(panel(page).locator('.field__counter').first()).toHaveText('49/42 · Quá dài');
  await expect(panel(page).locator('.field__counter--over')).toHaveCount(1);
});

test('AC41 says a slug another route uses in the same language, and saves nothing @local', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewRoute(page, baseURL);
  await fillGeneral(page);
  await panel(page).getByRole('button', { name: 'Đã đăng' }).click();
  await panel(page).getByRole('textbox', { name: 'Slug' }).fill(SEED_SLUG);
  await panel(page)
    .getByRole('textbox', { name: 'Tên tuyến (tiêu đề H1 của trang)' })
    .fill('E2E slug taken');
  await panel(page)
    .getByRole('textbox', { name: 'Title (hiện trên Google)' })
    .fill('E2E slug taken');
  await panel(page).getByRole('textbox', { name: 'Meta description' }).fill('E2E slug taken.');
  const save = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/admin/routes',
  );

  await page.getByRole('button', { name: 'Lưu' }).click();

  expect((await save).status()).toBe(409);
  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Tiếng Anh, Slug: Slug này đã có ở tuyến khác.',
  ]);
  await expect(panel(page).getByRole('textbox', { name: 'Slug' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page).toHaveURL(/\/routes\/new$/);
});

test('opens a route of the seed from its name, with its places, prices and translations', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = collectErrors(page);
  await signIn(page, baseURL);
  await page.goto('/routes');

  // By its link: a route added on the form may have the same places, so the same name.
  await page.locator(`a.rows__title[href="/routes/${SEED_ROUTE_ID}"]`).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Sửa tuyến: ${SEED_ROUTE}`);
  await expect(page.getByRole('combobox', { name: 'Điểm đi' })).toHaveValue(
    '01970000-0000-7000-8000-000000000103',
  );
  await expect(page.getByRole('textbox', { name: 'Quãng đường, km' })).toHaveValue('120');
  await expect(page.getByRole('textbox', { name: 'Thời gian, phút' })).toHaveAccessibleDescription(
    'Web hiện ≈ 3 giờ',
  );
  await expect(page.getByRole('textbox', { name: 'Giá xe 4 chỗ, đồng' })).toHaveValue(
    /^\d{1,3}(\.\d{3})+$/,
  );
  await expect(page.getByRole('tab', { name: 'English, Đã đăng' })).toBeVisible();
  await expect(panel(page).getByRole('textbox', { name: 'Slug' })).toHaveValue('hue-to-hoi-an');
  await expect(
    page.getByRole('region', { name: 'Điểm dừng' }).getByRole('combobox'),
  ).not.toHaveCount(0);
  expect((await scanWcag(page)).violations).toEqual([]);
  expect(errors).toEqual([]);
});
