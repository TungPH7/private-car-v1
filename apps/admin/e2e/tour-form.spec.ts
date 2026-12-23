import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { type FilePayload, webp } from './support/images';
import { signIn } from './support/sign-in';

// Epic PCAR-104. The form of a tour in the admin (Story PCAR-124, ADM-TRIP02 of docs/specs/PCAR-104/design.md): opened
// from "Thêm tour" and from the name of a tour on the Day trips page (ADM-TRIP01.4, .8), its layout from 320 px to 1440
// px, axe in the light and the dark mode, and the checks that save nothing (AC16). The admin speaks Vietnamese here, as
// its owner does. Only the test of a slug taken sends a save, which the api refuses, so it is tagged @local. A tour saved
// through both apps, with the web, is e2e/tour-edit.spec.ts.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
/** The narrowest screen WCAG 1.4.10 asks for, the rail of the admin, and the first width with the full sidebar. */
const OTHER_VIEWPORTS = [
  { width: 320, height: 720 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];
/** The seed of Development (R__seed_dev_tours.sql of the api): place lines and free text lines. */
const SEED_TOUR_ID = '01970000-0000-7000-8000-000000000501';
const SEED_SLUG = 'hue-city-tour-3-sites';
const HUE_ID = '01970000-0000-7000-8000-000000000103';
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

/** The admin requests the page sends from now on, as "POST /api/v1/admin/tours". */
function collectWrites(page: Page): string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' && request.url().includes('/api/v1/admin/'))
      sent.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  return sent;
}

async function openNewTour(page: Page, baseURL: string | undefined) {
  await signIn(page, baseURL);
  await page.goto('/day-trips');
  await page.getByRole('link', { name: 'Thêm tour' }).click();
  await expect(page).toHaveURL(/\/day-trips\/new$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thêm tour');
  await expect(page.getByRole('button', { name: 'Lưu' })).toBeVisible();
}

async function openSeedTour(page: Page, baseURL: string | undefined) {
  await signIn(page, baseURL);
  await page.goto(`/day-trips/${SEED_TOUR_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Sửa tour: \S/);
  await expect(itineraryLines(page).first()).toBeVisible();
}

function panel(page: Page) {
  return page.getByRole('tabpanel');
}

function errorSummary(page: Page) {
  return page.locator('.alert-summary');
}

function itineraryLines(page: Page) {
  return page.getByRole('list', { name: 'Lịch trình' }).locator(':scope > li');
}

function kindOf(page: Page, line: number) {
  return page.getByRole('group', { name: `Loại dòng, dòng ${String(line)}` });
}

function fitsTheScreen(page: Page) {
  return page.evaluate<boolean>(
    'document.documentElement.scrollWidth <= document.documentElement.clientWidth',
  );
}

/** From Huế, 480 minutes: the general card of a tour that may be saved. */
async function fillGeneral(page: Page) {
  await page.getByRole('combobox', { name: 'Xuất phát' }).selectOption({ label: 'Huế' });
  await page.getByRole('textbox', { name: 'Thời lượng, phút' }).fill('480');
}

async function chooseImage(page: Page, file: FilePayload) {
  const chooser = page.waitForEvent('filechooser');
  await page
    .getByRole('region', { name: 'Ảnh bìa' })
    .getByRole('button', { name: /^(Chọn ảnh|Đổi ảnh)$/ })
    .click();
  await (await chooser).setFiles(file);
}

test('AC15 opens the empty form of a new tour from "Thêm tour": hidden, every language a Draft, no line, at 1440 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = collectErrors(page);
  await openNewTour(page, baseURL);

  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Thông tin chung',
    'Ảnh bìa',
    'Lịch trình',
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
  await expect(panel(page).getByText('/en/day-trips/')).toBeVisible();
  await expect(page.getByText('Chưa có dòng lịch trình')).toBeVisible();
  // ADM-TRIP01.1: the parent item of the sidebar stays current on its child page.
  await expect(
    page
      .getByRole('complementary', { name: 'Điều hướng quản trị' })
      .getByRole('link', { name: 'Tour trong ngày' }),
  ).toHaveAttribute('aria-current', 'true');
  expect(errors).toEqual([]);
});

test('AC15 opens a tour of the seed from its name, with its city, prices, itinerary and translations', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = collectErrors(page);
  await signIn(page, baseURL);
  await page.goto('/day-trips');

  await page.locator(`a.rows__title[href="/day-trips/${SEED_TOUR_ID}"]`).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Sửa tour: \S/);
  await expect(page.getByRole('combobox', { name: 'Xuất phát' })).toHaveValue(HUE_ID);
  await expect(page.getByRole('textbox', { name: 'Thời lượng, phút' })).toHaveAccessibleDescription(
    /^Web hiện ≈ \d+ giờ/,
  );
  await expect(page.getByRole('textbox', { name: 'Giá xe 4 chỗ, đồng' })).toHaveValue(
    /^\d{1,3}(\.\d{3})+$/,
  );
  await expect(page.getByRole('tab', { name: 'English, Đã đăng' })).toBeVisible();
  // Each line is a chosen place, or a free text with its words in the language of the admin.
  const lines = itineraryLines(page);
  expect(await lines.count()).toBeGreaterThan(2);
  for (const line of await lines.all())
    await expect(line.getByRole('combobox').or(line.getByText(/^“.+”$/))).toBeVisible();
  // Each free text line has its text in the tab in view.
  const texts = panel(page).getByRole('group', { name: 'Chữ của các dòng lịch trình' });
  await expect(texts.getByRole('textbox')).toHaveCount(await lines.getByText(/^“.+”$/).count());
  await expect(texts.getByRole('textbox').first()).toHaveValue(/\S/);
  expect(errors).toEqual([]);
});

for (const viewport of [DESKTOP, PHONE]) {
  for (const mode of ['light', 'dark'] as const) {
    test(`AC16 axe finds no violation on the form of a tour, ${mode}, at ${String(viewport.width)} px, with and without errors`, async ({
      page,
      baseURL,
    }) => {
      const errors = collectErrors(page);
      await page.emulateMedia({ colorScheme: mode });
      await page.setViewportSize(viewport);
      await openSeedTour(page, baseURL);
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode);

      expect((await scanWcag(page)).violations).toEqual([]);

      // Again with the error summary and an error on every kind of field: a time, a place, a text and the general card.
      const sent = collectWrites(page);
      await page.getByRole('textbox', { name: 'Thời lượng, phút' }).fill('');
      await page.getByRole('textbox', { name: 'Giờ, dòng 1', exact: true }).fill('25:00');
      await page.getByRole('button', { name: 'Thêm dòng' }).click();
      await page.getByRole('button', { name: 'Thêm dòng' }).click();
      const last = await itineraryLines(page).count();
      await kindOf(page, last).getByRole('button', { name: 'Chữ tự do' }).click();
      await page.getByRole('button', { name: 'Lưu' }).click();
      await expect(errorSummary(page)).toBeFocused();
      expect((await scanWcag(page)).violations).toEqual([]);
      expect(await fitsTheScreen(page)).toBe(true);
      expect(sent).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

for (const viewport of [...OTHER_VIEWPORTS, PHONE, DESKTOP]) {
  test(`keeps the itinerary inside the screen at ${String(viewport.width)} px`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize(viewport);
    await openSeedTour(page, baseURL);

    expect(await fitsTheScreen(page)).toBe(true);
    const card = (await page.getByRole('region', { name: 'Lịch trình' }).boundingBox())!;
    for (const line of await itineraryLines(page).all()) {
      const box = (await line.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(card.x);
      expect(box.x + box.width).toBeLessThanOrEqual(card.x + card.width);
      for (const control of await line.locator('input, select, button').all()) {
        const inner = (await control.boundingBox())!;
        expect(inner.x).toBeGreaterThanOrEqual(box.x - 1);
        expect(inner.x + inner.width).toBeLessThanOrEqual(box.x + box.width + 1);
      }
    }
  });
}

test('puts a line of the itinerary on one row at 1440 px, and what it says under its time and its kind at 390 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openSeedTour(page, baseURL);
  const line = itineraryLines(page)
    .filter({ has: page.getByRole('combobox') })
    .first();
  const boxOf = async (part: ReturnType<Page['locator']>) => (await part.boundingBox())!;
  const parts = {
    time: line.getByRole('textbox'),
    kind: line.getByRole('group'),
    place: line.getByRole('combobox'),
    up: line.getByRole('button', { name: /lên$/ }),
  };

  const time = await boxOf(parts.time);
  const kind = await boxOf(parts.kind);
  const place = await boxOf(parts.place);
  const up = await boxOf(parts.up);
  expect(kind.x).toBeGreaterThan(time.x + time.width);
  expect(place.x).toBeGreaterThan(kind.x + kind.width);
  expect(up.x).toBeGreaterThan(place.x + place.width);
  expect(Math.abs(time.y - place.y)).toBeLessThan(2);

  await page.setViewportSize(PHONE);

  const phoneTime = await boxOf(parts.time);
  const phoneKind = await boxOf(parts.kind);
  const phonePlace = await boxOf(parts.place);
  const phoneUp = await boxOf(parts.up);
  expect(phoneUp.y + phoneUp.height).toBeLessThanOrEqual(phoneTime.y);
  expect(phoneKind.x).toBeGreaterThan(phoneTime.x + phoneTime.width);
  expect(phonePlace.y).toBeGreaterThanOrEqual(phoneTime.y + phoneTime.height);
  expect(phonePlace.y).toBeGreaterThanOrEqual(phoneKind.y + phoneKind.height);
});

test('AC16 saves nothing without the departure city and the duration, and focuses the summary', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewTour(page, baseURL);
  const sent = collectWrites(page);

  await page.getByRole('button', { name: 'Lưu' }).click();

  await expect(errorSummary(page)).toBeFocused();
  await expect(errorSummary(page)).toContainText('Có 2 lỗi, chưa lưu.');
  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Xuất phát: Chọn thành phố xuất phát.',
    'Thời lượng: Nhập thời lượng từ 1 đến 1.440 phút.',
  ]);
  await errorSummary(page)
    .getByRole('link', { name: /^Thời lượng/ })
    .click();
  const duration = page.getByRole('textbox', { name: 'Thời lượng, phút' });
  await expect(duration).toBeFocused();
  await expect(duration).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/day-trips\/new$/);
  expect(sent).toEqual([]);
});

test('AC16 saves nothing with a duration over a day, a price out of bounds, or a visible tour with no price', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewTour(page, baseURL);
  const sent = collectWrites(page);
  await fillGeneral(page);
  await page.getByRole('textbox', { name: 'Thời lượng, phút' }).fill('1441');
  await page.getByRole('textbox', { name: 'Giá xe 4 chỗ, đồng' }).fill('999');
  await page.getByRole('textbox', { name: 'Giá xe 7 chỗ, đồng' }).fill('một triệu');
  await page.getByRole('switch', { name: 'Hiện trên web' }).click();

  await page.getByRole('button', { name: 'Lưu' }).click();

  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Thời lượng: Nhập thời lượng từ 1 đến 1.440 phút.',
    'Giá xe 4 chỗ: Nhập giá từ 1.000 đến 100.000.000 ₫.',
    'Giá xe 7 chỗ: Giá phải là một số.',
  ]);
  // With no price at all, the switch says so.
  await page.getByRole('textbox', { name: 'Thời lượng, phút' }).fill('480');
  await page.getByRole('textbox', { name: 'Giá xe 4 chỗ, đồng' }).fill('');
  await page.getByRole('textbox', { name: 'Giá xe 7 chỗ, đồng' }).fill('');
  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Hiện trên web: Tour Hiện cần ít nhất một giá.',
  ]);
  expect(sent).toEqual([]);
});

test('AC16 saves nothing with a place line without its place, a free text line without its text, or a time that is not HH:MM', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewTour(page, baseURL);
  const sent = collectWrites(page);
  await fillGeneral(page);
  await page.getByRole('button', { name: 'Thêm dòng' }).click();
  await page.getByRole('button', { name: 'Thêm dòng' }).click();
  await page.getByRole('textbox', { name: 'Giờ, dòng 2' }).fill('24:00');
  await kindOf(page, 2).getByRole('button', { name: 'Chữ tự do' }).click();

  await page.getByRole('button', { name: 'Lưu' }).click();

  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Lịch trình, dòng 1: Chọn địa điểm.',
    'Lịch trình, dòng 2: Nhập giờ dạng HH:MM, như 08:30.',
    'Lịch trình, dòng 2: Nhập chữ cho dòng này ở một ngôn ngữ.',
  ]);
  await errorSummary(page).getByRole('link').first().click();
  await expect(page.getByRole('combobox', { name: 'Địa điểm, dòng 1' })).toBeFocused();
  // The text of one language, a Draft, is enough.
  await page.getByRole('tab', { name: /^Tiếng Việt/ }).click();
  await panel(page).getByRole('textbox', { name: 'Dòng 2', exact: true }).fill('Ăn trưa');
  await page.getByRole('textbox', { name: 'Giờ, dòng 2' }).fill('12:00');
  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Lịch trình, dòng 1: Chọn địa điểm.',
  ]);
  expect(sent).toEqual([]);
});

test('AC16 asks a Published translation for its slug, name, title, meta description and the text of each free text line, and refuses a slug with capitals', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewTour(page, baseURL);
  const sent = collectWrites(page);
  await fillGeneral(page);
  await page.getByRole('button', { name: 'Thêm dòng' }).click();
  await kindOf(page, 1).getByRole('button', { name: 'Chữ tự do' }).click();
  await panel(page).getByRole('textbox', { name: 'Dòng 1' }).fill('Lunch');
  await page.getByRole('tab', { name: /^Tiếng Việt/ }).click();
  await panel(page).getByRole('button', { name: 'Đã đăng' }).click();
  await page.getByRole('tab', { name: /^Français/ }).click();
  await panel(page).getByRole('textbox', { name: 'Slug' }).fill('Hue-En-Voiture');

  await page.getByRole('button', { name: 'Lưu' }).click();

  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Tiếng Việt, Slug: Nhập slug.',
    'Tiếng Việt, Tên tour (tiêu đề H1 của trang): Nhập tên tour.',
    'Tiếng Việt, Title (hiện trên Google): Nhập title.',
    'Tiếng Việt, Meta description: Nhập meta description.',
    'Tiếng Việt, Dòng 1: Nhập chữ cho dòng này.',
    'Tiếng Pháp, Slug: Slug chỉ có chữ thường không dấu, số và gạch ngang.',
  ]);
  await expect(page.getByRole('tab', { name: 'Tiếng Việt, Đã đăng, có lỗi' })).toBeVisible();
  await errorSummary(page)
    .getByRole('link', { name: /^Tiếng Việt, Dòng 1/ })
    .click();
  await expect(page.getByRole('tab', { name: /^Tiếng Việt/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(panel(page).getByRole('textbox', { name: 'Dòng 1' })).toBeFocused();
  expect(sent).toEqual([]);
});

test('AC16 refuses a WebP cover before sending it, and saves nothing until it is removed', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewTour(page, baseURL);
  const sent = collectWrites(page);
  await fillGeneral(page);

  await chooseImage(page, webp());

  await expect(page.getByText(TYPE_UNSUPPORTED)).toBeVisible();
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(errorSummary(page).getByRole('link')).toHaveText([`Ảnh bìa: ${TYPE_UNSUPPORTED}`]);
  expect(sent).toEqual([]);
});

test('AC16 says a slug another tour uses in the same language, and saves nothing @local', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openNewTour(page, baseURL);
  await fillGeneral(page);
  await panel(page).getByRole('button', { name: 'Đã đăng' }).click();
  await panel(page).getByRole('textbox', { name: 'Slug' }).fill(SEED_SLUG);
  await panel(page)
    .getByRole('textbox', { name: 'Tên tour (tiêu đề H1 của trang)' })
    .fill('E2E slug taken');
  await panel(page)
    .getByRole('textbox', { name: 'Title (hiện trên Google)' })
    .fill('E2E slug taken');
  await panel(page).getByRole('textbox', { name: 'Meta description' }).fill('E2E slug taken.');
  const save = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/admin/tours',
  );

  await page.getByRole('button', { name: 'Lưu' }).click();

  expect((await save).status()).toBe(409);
  await expect(errorSummary(page).getByRole('link')).toHaveText([
    'Tiếng Anh, Slug: Slug này đã có ở tour khác.',
  ]);
  await expect(panel(page).getByRole('textbox', { name: 'Slug' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page).toHaveURL(/\/day-trips\/new$/);
});

test('moves a line of the itinerary with the keyboard, the focus staying on its button', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openSeedTour(page, baseURL);
  const second = page.getByRole('button', { name: /^Chuyển dòng 2, .+ xuống$/ });
  const name = (await second.getAttribute('aria-label'))!;

  await second.focus();
  await page.keyboard.press('Enter');

  await expect(
    page.getByRole('button', { name: name.replace('dòng 2', 'dòng 3'), exact: true }),
  ).toBeFocused();
});
