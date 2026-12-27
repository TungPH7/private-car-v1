import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { webp } from './support/images';
import { signIn } from './support/sign-in';

// The contact channels in the admin (Story PCAR-163, ADM-SET03 of docs/specs/PCAR-152/design.md): the seven channels
// with "Thử mở", the QR code of WeChat, the opening message of each language with its preview, the address, the map and
// the hours. These tests save nothing: a save is tested through the admin and the web, in e2e/contact-channels.spec.ts,
// with the texts and the targets of each tab on a phone. The admin speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const PATH = '/settings/contact-channels';
const API_PATH = '**/api/v1/admin/contact-settings';
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
/** The first visit of a page waits for the dev server to build it. */
const FIRST_VISIT_MS = 20_000;
const CHANNELS = [
  'WhatsApp',
  'Zalo',
  'Messenger',
  'KakaoTalk',
  'LINE',
  'WeChat',
  'Gọi điện',
] as const;
const MAP_URL = 'https://www.google.com/maps/embed?pb=!1m14!2sHue';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

function field(page: Page, name: string) {
  return page.getByRole('textbox', { name, exact: true });
}

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

function toggle(page: Page, channel: string) {
  return page.getByRole('switch', { name: `Bật ${channel}`, exact: true });
}

function tryLink(page: Page, channel: string) {
  return page.getByRole('link', { name: `Thử mở ${channel} (mở tab mới)`, exact: true });
}

async function openForm(page: Page): Promise<void> {
  await page.goto(PATH);
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: FIRST_VISIT_MS });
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
  test(`AC22 opens "Kênh liên hệ" from the Settings group of the sidebar, with the seven channels, at ${viewport.width} px`, async ({
    page,
    baseURL,
  }) => {
    const { errors } = watch(page);
    await page.setViewportSize(viewport);
    await signIn(page, baseURL);
    if (viewport === PHONE) await page.getByRole('button', { name: 'Mở menu' }).click();
    const settings = page
      .getByRole('navigation')
      .getByRole('group', { name: 'Cài đặt' })
      .filter({ visible: true });
    await settings.getByRole('link', { name: 'Kênh liên hệ' }).click();

    await expect(page).toHaveURL(new RegExp(`${PATH}$`), { timeout: FIRST_VISIT_MS });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kênh liên hệ');
    await expect(page.getByRole('switch', { name: /^Bật / })).toHaveCount(CHANNELS.length);
    for (const channel of CHANNELS) await expect(toggle(page, channel)).toBeVisible();
    await expect(page.getByRole('img', { name: 'Ảnh xem trước' })).toBeVisible();
    expect(
      await page.evaluate<boolean>(
        'document.documentElement.scrollWidth > document.documentElement.clientWidth',
      ),
    ).toBe(false);
    expect(errors).toEqual([]);
  });
}

test('AC22 "Thử mở" opens the link of the web for the value typed, before it is saved, and WeChat has none', async ({
  page,
  baseURL,
}) => {
  const { saves } = watch(page);
  await page
    .context()
    .route('https://wa.me/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Chat</title>' }),
    );
  await signIn(page, baseURL);
  await openForm(page);

  await field(page, 'WhatsApp, +').fill('15555550177');
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    tryLink(page, 'WhatsApp').click(),
  ]);

  const opened = new URL(popup.url());
  expect(opened.origin + opened.pathname).toBe('https://wa.me/15555550177');
  expect(opened.searchParams.get('text')).toMatch(
    /^Hello [^{]+, I'd like to book a private car\.$/,
  );
  await popup.close();
  await expect(tryLink(page, 'WeChat')).toHaveCount(0);

  await field(page, 'WhatsApp, +').fill('');
  await expect(tryLink(page, 'WhatsApp')).toHaveAttribute('aria-disabled', 'true');
  expect(saves).toEqual([]);
});

test('AC22 a channel that is off keeps its value, and "Hủy thay đổi" puts the saved form back', async ({
  page,
  baseURL,
}) => {
  const { errors, saves } = watch(page);
  await signIn(page, baseURL);
  await openForm(page);
  const zalo = field(page, 'Zalo, +');
  const value = await zalo.inputValue();

  await toggle(page, 'Zalo').click();
  await expect(zalo).toBeDisabled();
  await expect(zalo).toHaveValue(value);
  await expect(page.getByText('Đang tắt: web ẩn nút Zalo.')).toBeVisible();
  await toggle(page, 'Zalo').click();
  await expect(zalo).toBeEnabled();
  await expect(zalo).toHaveValue(value);

  await zalo.fill('84000000001');
  await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();
  await button(page, 'Hủy thay đổi').click();

  await expect(zalo).toHaveValue(value);
  await expect(button(page, 'Lưu')).toBeFocused();
  expect(saves).toEqual([]);
  expect(errors).toEqual([]);
});

test('AC23 refuses a wrong number, a wrong ID, an empty message, a wrong map and hours that end first, and saves nothing', async ({
  page,
  baseURL,
}) => {
  const { saves } = watch(page);
  await signIn(page, baseURL);
  await openForm(page);

  await field(page, 'WhatsApp, +').fill('');
  await field(page, 'Zalo, +').fill('0905555010');
  await field(page, 'LINE').fill('@lantern');
  await page.getByRole('tab', { name: /^Français/ }).click();
  await field(page, 'Tin nhắn').fill('');
  await page.getByRole('tab', { name: /^English/ }).click();
  await field(page, 'Vị trí trên bản đồ').fill('javascript:alert(1)');
  await page.getByRole('combobox', { name: 'Từ' }).selectOption('21:00');
  await page.getByRole('combobox', { name: 'Đến' }).selectOption('20:30');
  await button(page, 'Lưu').click();

  const summary = page.getByRole('alert');
  await expect(summary).toBeFocused();
  await expect(summary.getByRole('link')).toHaveText([
    'WhatsApp: Kênh đang bật cần có số.',
    'Zalo: Chỉ gõ mã nước rồi số, 7 tới 15 chữ số.',
    'LINE: ID chỉ gồm chữ, số, dấu chấm, gạch dưới và gạch nối.',
    'Tiếng Pháp, Tin nhắn: Điền tin nhắn.',
    /^Vị trí trên bản đồ: /,
    'Giờ trả lời, Đến: Giờ kết thúc phải sau giờ bắt đầu.',
  ]);
  await summary.getByRole('link', { name: /^Tiếng Pháp/ }).click();
  await expect(field(page, 'Tin nhắn')).toBeFocused();
  await expect(page.getByRole('tab', { name: /^Français/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.reload();
  await expect(field(page, 'WhatsApp, +')).not.toHaveValue('', { timeout: FIRST_VISIT_MS });
  expect(saves).toEqual([]);
});

test('AC24 shows the whole QR code, and a refused file leaves it as it was', async ({
  page,
  baseURL,
}) => {
  const { saves } = watch(page);
  await signIn(page, baseURL);
  await openForm(page);
  const code = page.getByRole('img', { name: 'Ảnh xem trước' });
  // [the ratio of its box, the ratio of the image]: not cut, so the two are the same. NaN until it has loaded.
  await expect
    .poll(async () => {
      const [box = 0, image = 0] = await page.evaluate<number[]>(
        `(({ clientWidth, clientHeight, naturalWidth, naturalHeight }) => [clientWidth / clientHeight, naturalWidth / naturalHeight])(document.querySelector('.upload__image'))`,
      );
      return Math.abs(box - image);
    })
    .toBeLessThan(0.05);
  const src = (await code.getAttribute('src')) ?? '';

  await page.getByTestId('image-upload-input').setInputFiles(webp());

  await expect(page.getByRole('alert')).toContainText('Chỉ nhận JPEG và PNG.');
  await expect(code).toHaveAttribute('src', src);
  await expect(page.getByText('Có thay đổi chưa lưu')).toHaveCount(0);
  expect(saves).toEqual([]);
});

test('AC25 the preview has the name of the brand in place of {brand}, and follows every key', async ({
  page,
  baseURL,
}) => {
  await page.route('**/api/v1/site-settings', async (route) => {
    const response = await route.fetch();
    const settings = (await response.json()) as Record<string, unknown>;
    await route.fulfill({ response, json: { ...settings, brandName: 'Harbor Night Rides' } });
  });
  await signIn(page, baseURL);
  await openForm(page);
  await page.getByRole('tab', { name: /^Français/ }).click();

  await field(page, 'Tin nhắn').fill('Bonjour {brand}');
  const preview = page.getByRole('tabpanel');
  await expect(preview.getByText('Bonjour Harbor Night Rides', { exact: true })).toBeVisible();
  await field(page, 'Tin nhắn').press('End');
  await field(page, 'Tin nhắn').press('!');
  await expect(preview.getByText('Bonjour Harbor Night Rides!', { exact: true })).toBeVisible();
  await expect(preview.getByText('16 / 300')).toBeVisible();
});

test('AC32 the field of the map keeps only the URL of the embed code once it is left', async ({
  page,
  baseURL,
}) => {
  const { errors, saves } = watch(page);
  const maps: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(MAP_URL)) maps.push(request.url());
  });
  await signIn(page, baseURL);
  await openForm(page);
  const map = field(page, 'Vị trí trên bản đồ');

  await map.fill(`<iframe src="${MAP_URL}" width="600" height="450" loading="lazy"></iframe>`);
  await map.press('Tab');

  await expect(map).toHaveValue(MAP_URL);
  // Reading the code loads nothing of it.
  expect(maps).toEqual([]);
  expect(saves).toEqual([]);
  expect(errors).toEqual([]);
});

for (const [theme, mode] of [
  ['default', 'light'],
  ['default', 'dark'],
  ['christmas', 'light'],
] as const) {
  test(`AC27 axe finds no violation on the form and on its errors, theme ${theme}, ${mode}`, async ({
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
        await openForm(page);
        await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
        expect(await violations()).toEqual([]);

        await toggle(page, 'Zalo').click();
        await field(page, 'WhatsApp, +').fill('');
        await field(page, 'Tin nhắn').fill('');
        await button(page, 'Lưu').click();
        await expect(page.getByRole('alert')).toBeFocused();
        expect(await violations()).toEqual([]);
        await button(page, 'Hủy thay đổi').click();
      });
    }
  });
}

test('AC30 the api refuses a save with no account of the admin, and the form stays as it was', async ({
  page,
  baseURL,
}) => {
  await signIn(page, baseURL);
  await openForm(page);
  const saved = await field(page, 'WhatsApp, +').inputValue();

  // No Authorization header: the account of the admin is in the memory of its page alone.
  const answer = await page.request.put('/api/v1/admin/contact-settings', {
    data: { version: 0 },
  });

  expect(answer.status()).toBe(401);
  await page.reload();
  await expect(field(page, 'WhatsApp, +')).toHaveValue(saved, { timeout: FIRST_VISIT_MS });
});

test('AC30 says that the account has no right when the api answers 403, and keeps what was typed', async ({
  page,
  baseURL,
}) => {
  await page.route(API_PATH, (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({ status: 403, json: { status: 403, code: 'ACCESS_DENIED' } })
      : route.fallback(),
  );
  await signIn(page, baseURL);
  await openForm(page);

  await field(page, 'LINE').fill('changed');
  await button(page, 'Lưu').click();

  await expect(page.getByRole('alert')).toHaveText(
    'Tài khoản này không có quyền sửa kênh liên hệ.',
  );
  await expect(field(page, 'LINE')).toHaveValue('changed');
});
