import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// Epic PCAR-52. The Places page and the form of a place in the admin (Story PCAR-81, ADM-ROUT03 and ADM-ROUT04 of
// docs/specs/PCAR-52/design.md): the item "Địa điểm" right under "Tuyến xe" in the Content group of the sidebar (AC38),
// the list of the places with their airport badge, a new place saved in the 6 languages, and the checks that save
// nothing (AC35, AC36), on a desktop and on a phone. The admin speaks Vietnamese here, as its owner does. The test that
// adds a place is tagged @local: it writes to the api, and uses a name of its own, as the place stays there. Deleting a
// place is place-delete.spec.ts; the pickup through the admin and the web is e2e/place-pickup.spec.ts.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const SAVED_AT = /^Đã lưu lúc \d{2}:\d{2} · web cập nhật sau vài giây$/;
/** The tabs of the form, by the name of each language as a screen reader says it. */
const TABS = ['English', 'Tiếng Việt', '한국어', '中文', '日本語', 'Français'] as const;
/** The places of the seed of Development (R__seed_dev_routes.sql of the api), in Vietnamese. */
const SEED_AIRPORT = 'Sân bay Đà Nẵng';
const SEED_CITY = 'Đà Nẵng';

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

/** The rows of the place list, each a direct item of the list named by the H2 of its card. */
function placeRows(page: Page) {
  return page.getByRole('list', { name: 'Danh sách địa điểm' }).locator(':scope > li');
}

function placeRow(page: Page, name: string) {
  return placeRows(page).filter({ has: page.getByRole('link', { name, exact: true }) });
}

async function openPlaces(page: Page, baseURL: string | undefined) {
  await signIn(page, baseURL);
  await page.goto('/places');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Địa điểm');
  await expect(placeRows(page).first()).toBeVisible();
}

function panel(page: Page) {
  return page.getByRole('tabpanel');
}

async function openTab(page: Page, language: string) {
  await page.getByRole('tab', { name: new RegExp(`^${language}`) }).click();
}

/** Fills the name of each language of the form with `prefix` and the language, except those in `skip`. */
/** What ADM-ROUT03.8 says: the routes, the tours, both or nothing (AC17 of PCAR-104). */
const USAGE = /^(Dùng ở (\d+ tuyến|\d+ tour|\d+ tuyến, \d+ tour)|Chưa dùng)$/;

async function nameEveryLanguage(page: Page, prefix: string, skip: readonly string[] = []) {
  for (const language of TABS) {
    if (skip.includes(language)) continue;
    await openTab(page, language);
    await panel(page).getByRole('textbox', { name: 'Tên địa điểm' }).fill(`${prefix} ${language}`);
  }
}

test('AC38 lists "Địa điểm" right under "Tuyến xe" in the Content group, and opens the Places page, at 1440 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);

  const navigation = page
    .getByRole('complementary', { name: 'Điều hướng quản trị' })
    .getByRole('navigation');
  await expect(navigation.getByRole('group', { name: 'Nội dung' }).getByRole('link')).toHaveText([
    'Tuyến xe',
    'Địa điểm',
    'Tour trong ngày',
    'Thuê theo giờ',
    'Đội xe',
    'Trang thông tin',
  ]);

  await navigation.getByRole('link', { name: 'Địa điểm' }).click();

  await expect(page).toHaveURL(/\/places$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Địa điểm');
  await expect(navigation.getByRole('link', { name: 'Địa điểm' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('AC38 opens the Places page from "Địa điểm" in the drawer on a phone of 390 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  await signIn(page, baseURL);
  await page.getByRole('button', { name: 'Mở menu' }).click();
  const drawer = page.getByRole('dialog', { name: 'Điều hướng quản trị' });

  await expect(drawer.getByRole('group', { name: 'Nội dung' }).getByRole('link')).toHaveText([
    'Tuyến xe',
    'Địa điểm',
    'Tour trong ngày',
    'Thuê theo giờ',
    'Đội xe',
    'Trang thông tin',
  ]);
  await drawer.getByRole('link', { name: 'Địa điểm' }).click();

  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/places$/);
  await expect(page.getByRole('banner').getByText('Địa điểm')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Địa điểm');
});

test('AC35 lists the places A to Z with their airport badge and the routes using them, at 1440 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = collectErrors(page);
  await openPlaces(page, baseURL);

  const names = await placeRows(page).locator('.rows__title').allInnerTexts();
  const collator = new Intl.Collator('vi');
  expect(names).toEqual([...names].sort((first, second) => collator.compare(first, second)));
  await expect(placeRow(page, SEED_AIRPORT).getByText('Sân bay', { exact: true })).toBeVisible();
  await expect(placeRow(page, SEED_CITY).getByText('Sân bay', { exact: true })).toHaveCount(0);
  await expect(placeRow(page, SEED_CITY).getByText(USAGE)).toBeVisible();
  // ADM-ROUT03.6: the name in English under the Vietnamese one.
  await expect(placeRow(page, SEED_AIRPORT).getByText('Da Nang Airport')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Thêm địa điểm' })).toBeVisible();
  expect((await scanWcag(page)).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('AC35 stacks each place as a block on a phone of 390 px, with nothing wider than the screen', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  const errors = collectErrors(page);
  await openPlaces(page, baseURL);

  const row = placeRow(page, SEED_AIRPORT);
  const name = await row.getByRole('link', { name: SEED_AIRPORT }).boundingBox();
  const badge = await row.getByText('Sân bay', { exact: true }).boundingBox();
  const usage = await row.getByText(USAGE).boundingBox();
  expect(name && badge && badge.y >= name.y + name.height).toBe(true);
  expect(badge && usage && usage.y >= badge.y + badge.height).toBe(true);
  // ADM-ROUT03.4 as ADM-ROUT01.4: under the description, as wide as the list.
  const add = await page.getByRole('link', { name: 'Thêm địa điểm' }).boundingBox();
  const card = await page.getByRole('region', { name: 'Danh sách địa điểm' }).boundingBox();
  expect(add && card && Math.abs(add.width - card.width) <= 1).toBe(true);
  expect(
    await page.evaluate<boolean>(
      'document.documentElement.scrollWidth <= document.documentElement.clientWidth',
    ),
  ).toBe(true);
  expect((await scanWcag(page)).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('AC35 saves nothing and marks the field when a language has no name', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openPlaces(page, baseURL);
  await page.getByRole('link', { name: 'Thêm địa điểm' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thêm địa điểm');
  const unsaved = `E2E chưa lưu ${String(Date.now())}`;

  await nameEveryLanguage(page, unsaved, ['한국어']);
  await page.getByRole('button', { name: 'Lưu' }).click();

  const summary = page.getByRole('alert');
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('Có 1 lỗi, chưa lưu.');
  await summary.getByRole('link', { name: 'Tiếng Hàn, Tên địa điểm: Nhập tên tiếng Hàn.' }).click();
  const name = panel(page).getByRole('textbox', { name: 'Tên địa điểm' });
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/places\/new$/);
  await page.goto('/places');
  await expect(placeRows(page).first()).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(unsaved) })).toHaveCount(0);
});

test('AC36 saves nothing when an airport has only 1 of the 3 pickup items in a language', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  await page.goto('/places/new');
  await page.getByRole('switch', { name: 'Đây là sân bay' }).click();
  await nameEveryLanguage(page, `E2E sân bay chưa lưu ${String(Date.now())}`);
  await openTab(page, 'Tiếng Việt');
  const pickup = panel(page).getByRole('group', { name: 'Đón sân bay' });

  await pickup.getByRole('textbox', { name: 'Tài xế đợi ở đâu' }).fill('Cửa ra ga đến.');
  await page.getByRole('button', { name: 'Lưu' }).click();

  const summary = page.getByRole('alert');
  await expect(summary).toContainText('Có 2 lỗi, chưa lưu.');
  for (const label of ['Chờ bao lâu', 'Chuyến bay trễ thì sao']) {
    const field = pickup.getByRole('textbox', { name: label });
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription(
      'Nhập đủ cả 3 mục, hay xóa hết chữ của ngôn ngữ này.',
    );
  }
  await expect(page).toHaveURL(/\/places\/new$/);
});

test('AC35 adds a place with a name in the 6 languages, the airport mark and a short description @local', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = collectErrors(page);
  await openPlaces(page, baseURL);
  await page.getByRole('link', { name: 'Thêm địa điểm' }).click();
  // A name of its own: the place stays in the api.
  const name = `E2E sân bay ${String(Date.now())}`;

  await page.getByRole('switch', { name: 'Đây là sân bay' }).click();
  await nameEveryLanguage(page, name);
  await openTab(page, 'Tiếng Việt');
  await panel(page)
    .getByRole('textbox', { name: 'Mô tả ngắn (không bắt buộc)' })
    .fill('Sân bay của bài kiểm thử E2E.');
  await page.getByRole('button', { name: 'Lưu' }).click();

  await expect(page).toHaveURL(/\/places\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    `Sửa địa điểm: ${name} Tiếng Việt`,
  );
  await expect(page.getByRole('banner').getByRole('status')).toHaveText(SAVED_AT);
  expect((await scanWcag(page)).violations).toEqual([]);

  await page.getByRole('link', { name: 'Địa điểm', exact: true }).first().click();
  const row = placeRow(page, `${name} Tiếng Việt`);
  await expect(row).toBeVisible();
  await expect(row.getByText('Sân bay', { exact: true })).toBeVisible();
  await expect(row.getByText('Chưa dùng')).toBeVisible();
  expect(errors).toEqual([]);
});
