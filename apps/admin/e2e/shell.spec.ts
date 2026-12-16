import { expect, test } from '@playwright/test';

import { signIn } from './support/sign-in';

// The frame of the admin (PCAR-30, ADM-SET01 of docs/specs/PCAR-8/design.md): the sidebar, the top bar and the page
// title, on a desktop and on a phone. The admin speaks Vietnamese here, as its owner does: each test starts with vi as
// the language kept by the admin (the key of src/lib/i18n/config.ts), unless the test has chosen another since.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    `if (localStorage.getItem('${LANGUAGE_KEY}') === null) localStorage.setItem('${LANGUAGE_KEY}', 'vi');`,
  );
});

const DESKTOP = { width: 1440, height: 900 };
/** Whether an element of the page outside the open drawer has the focus. An expression: e2e/ has no DOM types. */
const FOCUS_ON_THE_PAGE_BEHIND = `(() => {
  const active = document.activeElement;
  return active !== null && active !== document.body && !document.querySelector('dialog[open]')?.contains(active);
})()`;
const PHONE = { width: 390, height: 844 };

/** Today at 09:00 on the clock of the browser: the greeting says good morning. */
function thisMorning(): Date {
  const morning = new Date();
  morning.setHours(9, 0, 0, 0);
  return morning;
}

test('AC8 opens / in the frame of ADM-SET01 on a desktop of 1440 px', async ({ page, baseURL }) => {
  await page.setViewportSize(DESKTOP);
  await page.clock.setFixedTime(thisMorning());
  await signIn(page, baseURL);

  await page.goto('/');

  await expect(page).toHaveURL(/\/settings\/holiday-theme$/);
  const sidebar = page.getByRole('complementary', { name: 'Điều hướng quản trị' });
  const wordmark = sidebar.getByRole('link', { name: /Lantern Drivers/ });
  await expect(wordmark).toBeVisible();
  await expect(wordmark).toContainText('Quản trị nội dung');
  // The Content group, with its first page since PCAR-88 (AC38 of PCAR-52), then the Settings group (AC10).
  await expect(sidebar.getByRole('group')).toHaveCount(2);
  await expect(sidebar.getByRole('group', { name: 'Nội dung' })).toBeVisible();
  await expect(sidebar.getByRole('group', { name: 'Cài đặt' })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Theme dịp lễ' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(sidebar.getByRole('switch', { name: 'Giao diện tối' })).toBeVisible();
  await expect(sidebar.getByRole('button', { name: /Tài khoản quản trị/ })).toBeVisible();

  const topBar = page.getByRole('banner');
  await expect(topBar.getByText('Chào buổi sáng')).toBeVisible();
  // The place of the save status line is there, empty until the Holiday theme page saves (AC22).
  await expect(topBar.getByRole('status')).toBeEmpty();

  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('Theme dịp lễ');
  const bar = await topBar.boundingBox();
  const heading = await title.boundingBox();
  expect(bar && heading && heading.y >= bar.y + bar.height).toBe(true);
});

test('AC8 greets by the clock of the device in the afternoon and the evening', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  const afternoon = thisMorning();
  afternoon.setHours(14);
  await page.clock.setFixedTime(afternoon);
  await signIn(page, baseURL);

  await expect(page.getByRole('banner').getByText('Chào buổi chiều')).toBeVisible();

  const evening = thisMorning();
  evening.setHours(19);
  await page.clock.setFixedTime(evening);
  await page.reload();
  await expect(page.getByRole('banner').getByText('Chào buổi tối')).toBeVisible();
});

test('AC9 opens the sidebar from "Mở menu" on a phone of 390 px, and Esc closes it', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(PHONE);
  await signIn(page, baseURL);

  const openMenu = page.getByRole('button', { name: 'Mở menu' });
  await expect(openMenu).toBeVisible();
  await expect(page.getByRole('banner').getByText('Theme dịp lễ')).toBeVisible();
  await expect(page.getByRole('banner').getByText(/^Chào buổi/)).toBeHidden();
  await expect(page.getByRole('complementary')).toBeHidden();

  await openMenu.click();

  const drawer = page.getByRole('dialog', { name: 'Điều hướng quản trị' });
  await expect(drawer).toBeVisible();
  await expect(openMenu).toHaveAttribute('aria-expanded', 'true');
  await expect(drawer.getByRole('link', { name: 'Theme dịp lễ' })).toBeVisible();
  await expect(drawer.getByRole('switch', { name: 'Giao diện tối' })).toBeVisible();
  // The focus moves into the drawer, and Tab never takes it to the page behind (NFR25): past the last item it goes to
  // the browser's own controls, then back to the first item, as a modal <dialog> does.
  await expect(drawer.locator(':focus')).toHaveCount(1);
  for (let step = 0; step < 6; step += 1) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate<boolean>(FOCUS_ON_THE_PAGE_BEHIND)).toBe(false);
  }

  await page.keyboard.press('Escape');

  await expect(drawer).toBeHidden();
  await expect(openMenu).toBeFocused();
  await expect(openMenu).toHaveAttribute('aria-expanded', 'false');
});

test('AC9 closes the drawer when an item is chosen', async ({ page, baseURL }) => {
  await page.setViewportSize(PHONE);
  await signIn(page, baseURL);
  await page.getByRole('button', { name: 'Mở menu' }).click();
  const drawer = page.getByRole('dialog', { name: 'Điều hướng quản trị' });

  await drawer.getByRole('link', { name: 'Theme dịp lễ' }).click();

  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/settings\/holiday-theme$/);
});

test('AC11 opens the home of the web of the same environment in a new tab', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  const runtimeConfig = (await (await page.request.get('/runtime-config.json')).json()) as {
    webUrl: string;
  };
  const viewOnWeb = page.getByRole('link', { name: 'Xem trên web (mở tab mới)' });
  await expect(viewOnWeb).toHaveAttribute('href', runtimeConfig.webUrl);
  await expect(viewOnWeb).toHaveAttribute('target', '_blank');

  const [webTab] = await Promise.all([page.context().waitForEvent('page'), viewOnWeb.click()]);

  await webTab.waitForLoadState();
  expect(new URL(webTab.url()).origin).toBe(new URL(runtimeConfig.webUrl).origin);
  // rel="noopener": the web cannot reach back into the admin.
  expect(await webTab.evaluate<boolean>('window.opener === null')).toBe(true);
  expect(page.url()).toMatch(/\/settings\/holiday-theme$/);
});

test('AC20 follows the colour scheme of the device, then keeps the mode chosen across a reload', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await page.emulateMedia({ colorScheme: 'dark' });
  await signIn(page, baseURL);
  const html = page.locator('html');
  const darkMode = page
    .getByRole('complementary', { name: 'Điều hướng quản trị' })
    .getByRole('switch', { name: 'Giao diện tối' });
  await expect(html).toHaveAttribute('data-mode', 'dark');
  await expect(darkMode).toHaveAttribute('aria-checked', 'true');

  await darkMode.click();

  await expect(html).toHaveAttribute('data-mode', 'light');
  await expect(darkMode).toHaveAttribute('aria-checked', 'false');
  await page.reload();
  await expect(html).toHaveAttribute('data-mode', 'light');
  await expect(darkMode).toHaveAttribute('aria-checked', 'false');
});

test('AC20 starts light on a light device', async ({ page, baseURL }) => {
  await page.setViewportSize(DESKTOP);
  await page.emulateMedia({ colorScheme: 'light' });
  await signIn(page, baseURL);

  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  await expect(
    page.getByRole('complementary').getByRole('switch', { name: 'Giao diện tối' }),
  ).toHaveAttribute('aria-checked', 'false');
});

test('switches the language from the account menu, and keeps it across a reload', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);
  const account = page.getByRole('button', { name: /Tài khoản quản trị/ });

  await account.click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Holiday theme');
  await expect(page.getByRole('button', { name: /Admin account/ })).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Holiday theme');
});

test('signs out from the account menu', async ({ page, baseURL }) => {
  await page.setViewportSize(DESKTOP);
  await signIn(page, baseURL);

  await page.getByRole('button', { name: /Tài khoản quản trị/ }).click();
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click();

  await expect(page).toHaveURL(/\/login$/);
});
