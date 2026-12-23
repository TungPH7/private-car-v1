import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// Epic PCAR-52. Deleting a place in the admin (Story PCAR-85, AC37; ADM-ROUT04.17 and ADM-ROUT04.18 of
// docs/specs/PCAR-52/design.md), and the same for tours (Story PCAR-127, AC17 of PCAR-104): a place that routes or tours
// use is not deleted, no dialog opens, and the page names them, each a link to its form; a place nothing uses is deleted
// once the dialog is confirmed, and the Places page says "Đã xóa địa điểm".
// The admin speaks Vietnamese here, as its owner does. The test that deletes is tagged @local: it adds a place of its
// own, with a name of its own, and deletes that one. The refusal through the admin and the web is
// e2e/place-name.spec.ts, and e2e/place-in-tour.spec.ts for the tours.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const SAVED_AT = /^Đã lưu lúc \d{2}:\d{2} · web cập nhật sau vài giây$/;
const TABS = ['English', 'Tiếng Việt', '한국어', '中文', '日本語', 'Français'] as const;
/** The airport of the seed of Development (R__seed_dev_routes.sql of the api), the origin of a route. */
const SEED_AIRPORT = 'Sân bay Đà Nẵng';
const SEED_AIRPORT_ROUTE = 'Sân bay Đà Nẵng → Hội An';
/** A city of the seed that both routes and tours use, more than any other place (R__seed_dev_tours.sql). */
const SEED_CITY = 'Huế';
const SEED_CITY_ROUTE = 'Huế → Hội An';
const SEED_CITY_TOUR = 'Huế City Tour – 3 Điểm';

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

function placeRows(page: Page) {
  return page.getByRole('list', { name: 'Danh sách địa điểm' }).locator(':scope > li');
}

async function openPlace(page: Page, baseURL: string | undefined, name: string) {
  await signIn(page, baseURL);
  await page.goto('/places');
  await page.getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Sửa địa điểm: ${name}`);
}

function deleteArea(page: Page) {
  return page.getByRole('region', { name: 'Xóa địa điểm' });
}

/** Adds a place with `name` and the language after it in each language, and waits for its page. */
async function addPlace(page: Page, name: string) {
  await page.goto('/places/new');
  for (const language of TABS) {
    await page.getByRole('tab', { name: new RegExp(`^${language}`) }).click();
    await page
      .getByRole('tabpanel')
      .getByRole('textbox', { name: 'Tên địa điểm' })
      .fill(`${name} ${language}`);
  }
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page).toHaveURL(/\/places\/[0-9a-f-]{36}$/);
  // In the top bar from 761px, under Save below (ADM-SET01.10).
  await expect(page.getByRole('status').filter({ hasText: SAVED_AT })).toBeVisible();
}

test('AC37 does not delete a place that routes use: no dialog, and the page names the routes, at 1440 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const errors = collectErrors(page);
  await openPlace(page, baseURL, SEED_AIRPORT);
  const area = deleteArea(page);
  await expect(area).toContainText('Chỉ xóa được địa điểm không tuyến hay tour nào dùng.');

  await area.getByRole('button', { name: 'Xóa địa điểm' }).click();

  const message = area.getByRole('alert');
  await expect(message).toContainText(`Chưa xóa được "${SEED_AIRPORT}" vì đang dùng ở: `);
  await expect(message).toContainText(`tuyến ${SEED_AIRPORT_ROUTE}`);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/places\/[0-9a-f-]{36}$/);
  expect((await scanWcag(page)).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('AC37 shows the message of a place in use under its button on a phone of 390 px, with nothing wider than the screen', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  await openPlace(page, baseURL, SEED_AIRPORT);
  const area = deleteArea(page);

  await area.getByRole('button', { name: 'Xóa địa điểm' }).click();

  const message = area.getByRole('alert');
  await expect(message).toBeVisible();
  const button = await area.getByRole('button', { name: 'Xóa địa điểm' }).boundingBox();
  const alert = await message.boundingBox();
  expect(alert?.y ?? 0).toBeGreaterThan((button?.y ?? 0) + (button?.height ?? 0));
  expect(
    await page.evaluate<boolean>(
      'document.documentElement.scrollWidth <= document.documentElement.clientWidth',
    ),
  ).toBe(true);
});

for (const mode of ['light', 'dark'] as const) {
  test(`AC17 names the routes and the tours using a place, each a link, with no axe violation, ${mode}, at 1440 px and 390 px`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: mode });
    await page.setViewportSize(DESKTOP);
    const errors = collectErrors(page);
    await openPlace(page, baseURL, SEED_CITY);
    await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
    const area = deleteArea(page);

    await area.getByRole('button', { name: 'Xóa địa điểm' }).click();

    const message = area.getByRole('alert');
    await expect(message).toContainText(`Chưa xóa được "${SEED_CITY}" vì đang dùng ở: tuyến `);
    await expect(message).toContainText(`tuyến ${SEED_CITY_ROUTE}`);
    await expect(message).toContainText(`tour ${SEED_CITY_TOUR}`);
    await expect(message.getByRole('link', { name: SEED_CITY_ROUTE })).toHaveAttribute(
      'href',
      /^\/routes\/[0-9a-f-]{36}$/,
    );
    await expect(message.getByRole('link', { name: SEED_CITY_TOUR })).toHaveAttribute(
      'href',
      /^\/day-trips\/[0-9a-f-]{36}$/,
    );
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    for (const viewport of [DESKTOP, PHONE]) {
      await page.setViewportSize(viewport);
      expect((await scanWcag(page)).violations).toEqual([]);
      // The long list wraps: nothing is wider than the screen.
      expect(
        await page.evaluate<boolean>(
          'document.documentElement.scrollWidth <= document.documentElement.clientWidth',
        ),
      ).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}

for (const [where, viewport] of [
  ['at 1440 px', DESKTOP],
  ['on a phone of 390 px', PHONE],
] as const) {
  test(`AC37 deletes a place nothing uses once the dialog is confirmed, and Places says so, ${where} @local`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize(viewport);
    const errors = collectErrors(page);
    await signIn(page, baseURL);
    // A place of its own, which no route or tour uses, with a name of its own.
    const name = `E2E xóa ${String(Date.now())}`;
    await addPlace(page, name);
    const area = deleteArea(page);
    const deleteButton = area.getByRole('button', { name: 'Xóa địa điểm' });
    // The delete area closes the page: the owner scrolls down to it.
    await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');

    // Esc closes the dialog, deletes nothing, and gives the focus back to the button.
    await deleteButton.click();
    const dialog = page.getByRole('alertdialog', { name: `Xóa "${name} Tiếng Việt"?` });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Không hoàn tác được.');
    // Over the page as it is scrolled, whole, not at the top of the document.
    await expect(dialog).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('button', { name: 'Hủy' })).toBeFocused();
    expect((await scanWcag(page)).violations).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(deleteButton).toBeFocused();

    await deleteButton.click();
    await dialog.getByRole('button', { name: 'Xóa', exact: true }).click();

    await expect(page).toHaveURL(/\/places$/);
    // In the top bar from 761px, under the title of the page below (ADM-SET01.10).
    await expect(page.getByRole('status').filter({ hasText: 'Đã xóa địa điểm' })).toBeVisible();
    await expect(placeRows(page).first()).toBeVisible();
    await expect(page.getByRole('link', { name: `${name} Tiếng Việt`, exact: true })).toHaveCount(
      0,
    );
    expect(errors).toEqual([]);
  });
}
