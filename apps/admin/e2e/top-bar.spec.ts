import { expect, type Page, test } from '@playwright/test';

import { signIn } from './support/sign-in';

// Bug PCAR-100: the top bar of the admin (ADM-SET01.9–.11, .19, .20 of docs/specs/PCAR-8/design.md) sticks to the top
// of the page, and once the page scrolls the cards slide under it. It must cover them, in light and dark, on a desktop,
// on the rail and on a phone, so the greeting, the save status, "View on web", "Open menu" and the page name stay
// readable; and a control the keyboard reaches under it must not stay hidden by it (WCAG 2.2, 2.4.11 Focus Not
// Obscured, NFR25 of docs/specs/PCAR-8/spec.md). The admin speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const RAIL = { width: 1000, height: 900 };
const PHONE = { width: 390, height: 844 };
/** A place of the seed of Development (R__seed_dev_routes.sql of the api) whose page is longer than the screen. */
const LONG_PLACE = 'Hội An';
const MODES = ['light', 'dark'] as const;
/** How far the page scrolls, so its cards slide under the bar. */
const SCROLL_BY = 300;

/**
 * Whether the top bar hides what slides under it: its glass layer (the ::before of ADM-SET01.22) shows, with a backdrop
 * filter (the glass of the admin) or a background that is near opaque. An expression: e2e/ has no DOM types.
 */
const TOP_BAR_COVERS = `(() => {
  const style = getComputedStyle(document.querySelector('header.top'), '::before');
  const channels = (style.backgroundColor.match(/[\\d.]+/g) ?? []).map(Number);
  const alpha = channels.length === 4 ? channels[3] : 1;
  return style.content !== 'none' && Number(style.opacity) === 1 && (style.backdropFilter !== 'none' || alpha >= 0.8);
})()`;

/** Whether the bar shows nothing behind its words, as the images of ADM-SET01 draw it at the top of a page. */
const TOP_BAR_CLEAR = `(() => {
  const style = getComputedStyle(document.querySelector('header.top'), '::before');
  return style.content === 'none' || Number(style.opacity) === 0;
})()`;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

async function openLongPlace(page: Page, baseURL: string | undefined) {
  await signIn(page, baseURL);
  await page.goto('/places');
  await page.getByRole('link', { name: LONG_PLACE, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Sửa địa điểm: ${LONG_PLACE}`);
}

/** Scrolls the page down, and checks it moved, so the cards sit under the bar. */
async function scrollUnderTheBar(page: Page) {
  await page.evaluate(`window.scrollTo(0, ${SCROLL_BY})`);
  await expect.poll(() => page.evaluate<number>('window.scrollY')).toBeGreaterThan(100);
}

async function expectTheBarToCover(page: Page) {
  for (const mode of MODES) {
    await page.emulateMedia({ colorScheme: mode });
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
    await expect(page.getByRole('switch', { name: 'Đây là sân bay' })).toBeVisible();
    // A reload may keep the scroll of the page: start from its top, where the bar keeps the look of ADM-SET01.
    await page.evaluate('window.scrollTo(0, 0)');
    await expect
      .poll(() => page.evaluate<boolean>(TOP_BAR_CLEAR), {
        message: `the bar is clear at the top in ${mode}`,
      })
      .toBe(true);
    await scrollUnderTheBar(page);
    await expect(page.getByRole('banner')).toBeVisible();
    await expect
      .poll(() => page.evaluate<boolean>(TOP_BAR_COVERS), {
        message: `the bar covers the page in ${mode}`,
      })
      .toBe(true);
  }
}

test('AC8 keeps the top bar readable over a scrolled page at 1440px', async ({ page, baseURL }) => {
  await page.setViewportSize(DESKTOP);
  await openLongPlace(page, baseURL);

  await expect(page.getByRole('banner').getByText(/^Chào buổi/)).toBeVisible();
  await expectTheBarToCover(page);
});

test('AC8 keeps the top bar readable over a scrolled page on the rail at 1000px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize(RAIL);
  await openLongPlace(page, baseURL);

  await expect(page.getByRole('banner').getByText(/^Chào buổi/)).toBeVisible();
  await expectTheBarToCover(page);
});

test('AC9 keeps the top bar readable over a scrolled page at 390px', async ({ page, baseURL }) => {
  await page.setViewportSize(PHONE);
  await openLongPlace(page, baseURL);

  await expect(page.getByRole('button', { name: 'Mở menu' })).toBeVisible();
  await expectTheBarToCover(page);
});

test('AC8 keeps a control the keyboard reaches clear of the top bar', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: DESKTOP.width, height: 720 });
  await openLongPlace(page, baseURL);
  const airport = page.getByRole('switch', { name: 'Đây là sân bay' });
  const chooseImage = page.getByRole('button', { name: 'Chọn ảnh' });
  const bar = page.getByRole('banner');
  // Scroll until the switch sits under the bar, with "Chọn ảnh" just after it still in sight.
  const barBox = await bar.boundingBox();
  const switchBox = await airport.boundingBox();
  expect(barBox && switchBox).toBeTruthy();
  if (!barBox || !switchBox) return;
  await page.evaluate(`window.scrollTo(0, ${Math.round(switchBox.y - barBox.height / 2)})`);
  await chooseImage.focus();

  await page.keyboard.press('Shift+Tab');

  await expect(airport).toBeFocused();
  const barAfter = await bar.boundingBox();
  const switchAfter = await airport.boundingBox();
  expect(barAfter && switchAfter && switchAfter.y >= barAfter.y + barAfter.height).toBe(true);
});
