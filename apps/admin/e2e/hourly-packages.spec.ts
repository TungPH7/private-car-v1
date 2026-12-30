import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// The Hourly car hire page of the admin (Story PCAR-130, ADM-TRIP03 of docs/specs/PCAR-104/design.md; AC19): the item
// "Thuê theo giờ" of the Content group of the sidebar, and the form of every package, on a desktop and on a
// phone, in the light and the dark mode. These tests save nothing: a save is tested through the admin and the web, in
// e2e/hourly-packages.spec.ts. The admin speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const RAIL = { width: 768, height: 1024 };
const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 320, height: 640 };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

function packages(page: Page) {
  return page.getByRole('list', { name: 'Các gói' }).locator(':scope > li');
}

function field(page: Page, name: string) {
  return page.getByRole('textbox', { name, exact: true });
}

async function openPackages(page: Page, baseURL: string | undefined): Promise<void> {
  await signIn(page, baseURL);
  await page.goto('/hourly-car-hire');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thuê theo giờ');
  await expect(page.getByRole('button', { name: 'Thêm gói' })).toBeVisible();
}

/** Adds a package and gives its number, whatever packages the api has. */
async function addPackage(page: Page): Promise<number> {
  await page.getByRole('button', { name: 'Thêm gói' }).click();
  return packages(page).count();
}

/** A package of 6 hours and 70 km with 800,000 dong for the 4-seat car. */
async function addRightPackage(page: Page): Promise<number> {
  const number = await addPackage(page);
  await field(page, `Số giờ, gói ${number}`).fill('6');
  await field(page, `Giới hạn km, gói ${number}`).fill('70');
  await field(page, `Giá trọn gói, Xe 4 chỗ, gói ${number}`).fill('800000');
  return number;
}

function overflows(page: Page): Promise<boolean> {
  return page.evaluate<boolean>(
    'document.documentElement.scrollWidth > document.documentElement.clientWidth',
  );
}

/** Counts the saves the page sends from here on. */
function countSaves(page: Page): string[] {
  const saves: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'PUT') saves.push(request.url());
  });
  return saves;
}

test('AC19 opens the page from "Thuê theo giờ" in the Content group of the sidebar, at 1440 px', async ({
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
  await navigation.getByRole('link', { name: 'Thuê theo giờ' }).click();

  await expect(page).toHaveURL(/\/hourly-car-hire$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thuê theo giờ');
  await expect(navigation.getByRole('link', { name: 'Thuê theo giờ' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

for (const viewport of [DESKTOP, RAIL, PHONE, SMALL_PHONE]) {
  test(`AC19 shows a package with its hours, its km, its name on the web and its prices, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.setViewportSize(viewport);
    await openPackages(page, baseURL);
    const number = await addPackage(page);
    await expect(field(page, `Số giờ, gói ${number}`)).toBeFocused();
    await field(page, `Số giờ, gói ${number}`).fill('6');
    await field(page, `Giới hạn km, gói ${number}`).fill('70');
    const price = field(page, `Giá trọn gói, Xe 4 chỗ, gói ${number}`);
    await price.fill('800000');
    await price.blur();

    const one = packages(page).last();
    await expect(one.getByText('Web hiện: 6 giờ · tối đa 70 km')).toBeVisible();
    await expect(price).toHaveValue('800.000');
    await expect(one.getByRole('group', { name: 'Xe 7 chỗ' }).getByRole('textbox')).toHaveCount(3);

    // From 761px the three prices of a car are side by side; below, every field is in one column.
    const inputs = await one.getByRole('group', { name: 'Xe 4 chỗ' }).getByRole('textbox').all();
    const boxes = await Promise.all(inputs.map((input) => input.boundingBox()));
    expect(boxes).toHaveLength(3);
    expect(new Set(boxes.map((box) => box?.y)).size).toBe(viewport.width >= 761 ? 1 : 3);
    expect(await overflows(page)).toBe(false);
    expect(errors).toEqual([]);
  });
}

test('AC19 moves a package with the keyboard, the focus staying on its button', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await openPackages(page, baseURL);
  await addRightPackage(page);
  const number = await addPackage(page);
  const down = page.getByRole('button', { name: 'Chuyển gói 6 giờ, 70 km xuống' });

  await down.focus();
  await page.keyboard.press('Enter');

  await expect(field(page, `Số giờ, gói ${number}`)).toHaveValue('6');
  await expect(down).toBeFocused();
  await expect(down).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText(`Gói 6 giờ, 70 km: vị trí ${number} trên ${number}`)).toHaveAttribute(
    'role',
    'status',
  );
});

test('AC19 removes a package at once, and it is back after a reload with no save', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  await openPackages(page, baseURL);
  const before = await packages(page).count();
  test.skip(before === 0, 'The api under test has no package to remove'); // reason: an environment may have none

  await packages(page)
    .first()
    .getByRole('button', { name: /^Bỏ gói / })
    .click();

  await expect(packages(page)).toHaveCount(before - 1);
  await page.reload();
  await expect(packages(page)).toHaveCount(before);
});

for (const viewport of [DESKTOP, PHONE]) {
  for (const mode of ['light', 'dark'] as const) {
    test(`AC19 axe finds no violation on the packages, their errors and the empty state, ${mode}, at ${viewport.width} px`, async ({
      page,
      baseURL,
    }) => {
      await page.emulateMedia({ colorScheme: mode });
      await page.setViewportSize(viewport);
      const saves = countSaves(page);
      await openPackages(page, baseURL);
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
      await addRightPackage(page);
      expect((await scanWcag(page)).violations).toEqual([]);

      // An empty package: three errors, in the summary and under their fields.
      const number = await addPackage(page);
      await page.getByRole('button', { name: 'Lưu', exact: true }).click();
      const summary = page.getByRole('alert');
      await expect(summary).toContainText('Có 3 lỗi, chưa lưu.');
      await expect(summary).toBeFocused();
      await expect(field(page, `Số giờ, gói ${number}`)).toHaveAttribute('aria-invalid', 'true');
      expect((await scanWcag(page)).violations).toEqual([]);

      while ((await packages(page).count()) > 0)
        await packages(page)
          .first()
          .getByRole('button', { name: /^Bỏ gói / })
          .click();
      await expect(page.getByRole('heading', { level: 2, name: 'Chưa có gói nào' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Thêm gói' })).toBeFocused();
      expect((await scanWcag(page)).violations).toEqual([]);
      expect(saves).toEqual([]);
    });
  }
}
