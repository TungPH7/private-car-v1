import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@/config/paths';
import { type ContactSettingsInput } from '@/features/contact-settings/api/contact-settings';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import {
  CONTACT_SETTINGS,
  savedContactSettings,
  SITE_SETTINGS,
  UPLOADED_IMAGE,
} from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import {
  fireEvent,
  renderWithRouter,
  type RenderResultWithStore,
  screen,
  waitFor,
  within,
} from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { ContactChannelsRoute } from './contact-channels-route';

// The page of the contact channels (ADM-SET03; AC22–AC25, AC30 and AC32 of PCAR-152), in Vietnamese as its owner reads
// it. The form is CONTACT_SETTINGS: every channel on but the phone. The layout at each width, and the web once saved, are
// the E2E's.

/** A test that fills the form takes a few seconds when the whole suite runs at once. */
const FORM_TIMEOUT_MS = 15_000;
const PATH = '*/v1/admin/contact-settings';
const MAP_URL = 'https://www.google.com/maps/embed?pb=!1m14!2sHue';

async function renderPage() {
  await testI18n.changeLanguage('vi');
  return renderWithRouter(
    createMemoryRouter(
      [
        { path: paths.holidayTheme.path, element: <h1>Another page</h1> },
        { path: paths.contactChannels.path, element: <ContactChannelsRoute /> },
        { path: paths.accessDenied.path, element: <p>No access page</p> },
      ],
      { initialEntries: [paths.contactChannels.getHref()] },
    ),
  );
}

async function renderForm() {
  const result = await renderPage();
  await screen.findByRole('tablist', { name: 'Tin nhắn theo ngôn ngữ' });
  return result;
}

/** Answers PUT with the form it was sent, saved, and keeps each body. */
function captureSaves() {
  const bodies: ContactSettingsInput[] = [];
  server.use(
    http.put(PATH, async ({ request }) => {
      const body = (await request.json()) as ContactSettingsInput;
      bodies.push(body);
      return HttpResponse.json(
        savedContactSettings(body as Parameters<typeof savedContactSettings>[0]),
      );
    }),
  );
  return bodies;
}

function answerPut(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put(PATH, resolver));
}

function field(name: string) {
  return screen.getByRole<HTMLInputElement>('textbox', { name });
}

/** Sets a field at once: typing every character takes seconds. */
function fill(name: string, text: string) {
  fireEvent.change(field(name), { target: { value: text } });
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

function toggle(channel: string) {
  return screen.getByRole('switch', { name: `Bật ${channel}` });
}

function tryLink(channel: string) {
  return screen.getByRole('link', { name: `Thử mở ${channel} (mở tab mới)` });
}

function openTab({ user }: RenderResultWithStore, language: RegExp) {
  return user.click(screen.getByRole('tab', { name: language }));
}

function card(name: string) {
  return screen.getByRole('region', { name });
}

function choose(file: File) {
  fireEvent.change(screen.getByTestId('image-upload-input'), { target: { files: [file] } });
}

function imageFile(type: string) {
  return new File([new Uint8Array([1, 2, 3])], 'code', { type });
}

async function summaryLines(): Promise<string[]> {
  const title = await screen.findByText(/chưa lưu\.$/);
  return within(title.closest<HTMLElement>('.alert-summary')!)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
}

afterEach(() => {
  resetApiAuth();
});

describe('the page of the contact channels', () => {
  it('AC22 has its title and says what the channels are for', async () => {
    await renderForm();

    expect(screen.getByRole('heading', { level: 1, name: 'Kênh liên hệ' })).toBeInTheDocument();
    expect(screen.getByText(/Tắt một kênh thì web ẩn nó ở mọi nơi\.$/)).toBeInTheDocument();
  });

  it('shows a skeleton until the form comes', async () => {
    server.use(http.get(PATH, () => delay('infinite')));
    await renderPage();

    expect(screen.getByLabelText('Đang tải kênh liên hệ')).toHaveAttribute('aria-busy', 'true');
  });

  it('says the form did not load, and loads it again', async () => {
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 500 })));
    const { user } = await renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được kênh liên hệ.');

    server.resetHandlers();
    await user.click(button('Thử lại'));

    expect(await screen.findByRole('tablist')).toBeInTheDocument();
  });

  it('AC30 sends an account without the right to the No access page', async () => {
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 403 })));
    await renderPage();

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('AC30 asks to sign in again when the session has ended', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 401 })));
    await renderPage();

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('the channels', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC22 has a field, a hint and a switch for each of the seven, in the order of the design', async () => {
    await renderForm();

    const rows = within(card('App chat và điện thoại'));
    expect(
      rows
        .getAllByRole('switch')
        .map((item) => [item.getAttribute('aria-label'), item.getAttribute('aria-checked')]),
    ).toEqual([
      ['Bật WhatsApp', 'true'],
      ['Bật Zalo', 'true'],
      ['Bật Messenger', 'true'],
      ['Bật KakaoTalk', 'true'],
      ['Bật LINE', 'true'],
      ['Bật WeChat', 'true'],
      ['Bật Gọi điện', 'false'],
    ]);
    // The prefix is part of the name a screen reader says.
    expect(field('WhatsApp, +')).toHaveValue('15555550100');
    expect(field('Zalo, +')).toHaveValue('15555550101');
    expect(field('Messenger, m.me/')).toHaveValue('lanterndrivers.test');
    expect(field('KakaoTalk')).toHaveAccessibleDescription(
      'ID của Kênh KakaoTalk: phần sau pf.kakao.com/, thường bắt đầu bằng _.',
    );
    expect(field('LINE')).toHaveAccessibleDescription('LINE ID, không có @.');
    expect(field('WeChat')).toHaveValue('lantern-wechat');
  });

  it('AC22 dims a channel that is off, keeps its value, and gives it back when it is on again', async () => {
    const { user } = await renderForm();
    const phone = field('Gọi điện, +');
    expect(phone).toBeDisabled();
    expect(phone).toHaveValue('15555550102');
    expect(phone).toHaveAccessibleDescription('Đang tắt: web ẩn nút gọi.');
    expect(screen.queryByRole('link', { name: /^Thử mở Gọi điện/ })).not.toBeInTheDocument();

    await user.click(toggle('Gọi điện'));

    expect(phone).toBeEnabled();
    expect(phone).toHaveValue('15555550102');
    expect(tryLink('Gọi điện')).toHaveAttribute('href', 'tel:+15555550102');

    await user.click(toggle('Zalo'));

    expect(toggle('Zalo')).toHaveAttribute('aria-checked', 'false');
    expect(field('Zalo, +')).toHaveAccessibleDescription('Đang tắt: web ẩn nút Zalo.');
    expect(field('Zalo, +')).toHaveValue('15555550101');
  });

  it('AC22 "Thử mở" opens the link of the web for the value typed, before it is saved, in a new tab', async () => {
    const result = await renderForm();
    const english = encodeURIComponent("Hello Lantern Drivers, I'd like to book a private car.");
    expect(tryLink('WhatsApp')).toHaveAttribute(
      'href',
      `https://wa.me/15555550100?text=${english}`,
    );
    expect(tryLink('Zalo')).toHaveAttribute('href', 'https://zalo.me/15555550101');
    expect(tryLink('KakaoTalk')).toHaveAttribute('href', 'https://pf.kakao.com/_lantern/chat');
    // jsdom is a computer: LINE opens the page of the account, with its QR code.
    expect(tryLink('LINE')).toHaveAttribute(
      'href',
      'https://line.me/R/ti/p/%40lanterndrivers.test',
    );
    expect(tryLink('LINE')).toHaveAttribute('target', '_blank');
    expect(tryLink('LINE')).toHaveAttribute('rel', 'noreferrer');
    expect(screen.queryByRole('link', { name: /^Thử mở WeChat/ })).not.toBeInTheDocument();

    fill('WhatsApp, +', '84000000001');
    await openTab(result, /^Français/);
    fill('Tin nhắn', 'Bonjour {brand} !');

    expect(tryLink('WhatsApp')).toHaveAttribute(
      'href',
      'https://wa.me/84000000001?text=Bonjour%20Lantern%20Drivers%20!',
    );
  });

  it.each(['', '0905', '+15555550100'])(
    'AC22 "Thử mở" is off while the field holds "%s"',
    async (value) => {
      await renderForm();

      fill('WhatsApp, +', value);

      expect(tryLink('WhatsApp')).toHaveAttribute('aria-disabled', 'true');
      expect(tryLink('WhatsApp')).not.toHaveAttribute('href');
    },
  );
});

describe('the opening message', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC25 shows the message of the tab with the brand name in place of {brand}, at every key', async () => {
    server.use(
      http.get('*/v1/site-settings', () =>
        HttpResponse.json({ ...SITE_SETTINGS, brandName: 'Huế $& Cars' }),
      ),
    );
    const result = await renderForm();
    const message = card('Tin nhắn mở đầu');
    expect(
      await within(message).findByText("Hello Huế $& Cars, I'd like to book a private car."),
    ).toBeInTheDocument();
    expect(field('Tin nhắn')).toHaveAccessibleDescription(/Gõ \{brand\} để chèn tên thương hiệu\./);

    await openTab(result, /^Français/);
    fill('Tin nhắn', 'Salut {brand}');

    expect(within(message).getByText('Salut Huế $& Cars')).toBeInTheDocument();
    expect(within(message).getByText('13 / 300')).toBeInTheDocument();
  });

  it('AC25 has no preview of an empty message, and marks its tab', async () => {
    await renderForm();
    const panel = within(screen.getByRole('tabpanel'));
    expect(panel.getByText('Khách thấy như sau trong WhatsApp:')).toBeInTheDocument();

    fill('Tin nhắn', ' ');

    expect(panel.queryByText('Khách thấy như sau trong WhatsApp:')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'English, Chưa có tin nhắn' })).toBeInTheDocument();
  });

  it('AC23 counts as the web does, and says a message is too long', async () => {
    await renderForm();

    fill('Tin nhắn', `${'a'.repeat(299)}🚗`);

    expect(screen.getByText(/301 \/ 300/)).toHaveTextContent('301 / 300 · Quá dài');
  });
});

describe('the address, the map and the hours', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC32 keeps only the URL of the embed code of Google Maps, once the field is left', async () => {
    await renderForm();
    const map = field('Vị trí trên bản đồ');

    fill('Vị trí trên bản đồ', `<iframe src="${MAP_URL}" width="600"></iframe>`);
    fireEvent.blur(map);

    expect(map).toHaveValue(MAP_URL);
  });

  it('AC32 saves the URL alone when the code was just pasted, and shows it', async () => {
    const bodies = captureSaves();
    await renderForm();

    fill('Vị trí trên bản đồ', `<iframe src="${MAP_URL}"></iframe>`);
    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => expect(bodies[0]?.mapEmbedUrl).toBe(MAP_URL));
    await waitFor(() => expect(field('Vị trí trên bản đồ')).toHaveValue(MAP_URL));
  });

  it('AC22 offers the hours in steps of 30 minutes, and none', async () => {
    const bodies = captureSaves();
    const { user } = await renderForm();
    const from = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Từ' });
    const to = screen.getByRole('combobox', { name: 'Đến' });
    expect(from).toHaveValue('06:00');
    expect(to).toHaveValue('22:00');
    expect(from.options).toHaveLength(49);

    await user.selectOptions(from, 'Không hiện');
    await user.selectOptions(to, 'Không hiện');
    fill('Địa chỉ', '');
    await user.click(button('Lưu'));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ replyHours: null, address: null });
  });
});

describe('the first app suggested', () => {
  it('names the app of each language, as the web orders them (AC12)', async () => {
    await renderForm();

    const suggested = within(card('App gợi ý đầu tiên'));
    expect(suggested.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Tiếng Việt',
      'English, Français',
      '日本語',
      '한국어',
      '中文',
    ]);
    expect(suggested.getAllByRole('definition').map((item) => item.textContent)).toEqual([
      'Zalo',
      'WhatsApp',
      'LINE',
      'KakaoTalk',
      'WeChat',
    ]);
  });
});

describe('the QR code of WeChat', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC24 shows the whole image in use, and where to find one in WeChat', async () => {
    await renderForm();

    const qr = within(card('Mã QR WeChat'));
    expect(qr.getByRole('img').getAttribute('src')).toContain(CONTACT_SETTINGS.wechatQr.key);
    expect(qr.getByRole('img').closest('.upload')).toHaveClass('upload--whole');
    expect(qr.getByRole('button', { name: 'Đổi ảnh' })).toHaveAccessibleDescription(
      'JPEG hoặc PNG, tối đa 10 MB. Lấy trong WeChat: Tôi → Mã QR của tôi → Lưu ảnh.',
    );
  });

  it('AC24 saves the image chosen', async () => {
    const bodies = captureSaves();
    const { user } = await renderForm();

    choose(imageFile('image/png'));
    await waitFor(() => expect(screen.queryByText('Đang tải ảnh lên…')).not.toBeInTheDocument());
    await user.click(button('Lưu'));

    await waitFor(() => expect(bodies[0]?.wechatQrImageId).toBe(UPLOADED_IMAGE.id));
  });

  it('AC24 holds the save while an image uploads', async () => {
    server.use(http.post('*/v1/admin/images', () => delay('infinite')));
    const bodies = captureSaves();
    await renderForm();

    choose(imageFile('image/png'));

    expect(await screen.findByText('Đang tải ảnh lên…')).toBeInTheDocument();
    expect(button('Lưu')).toHaveAttribute('aria-disabled', 'true');
    fireEvent.submit(document.querySelector('form')!);
    expect(bodies).toEqual([]);
  });

  it('AC24 says why a file is refused and keeps the image in use, which the next save keeps too', async () => {
    const bodies = captureSaves();
    const { user } = await renderForm();

    choose(imageFile('image/webp'));

    expect(screen.getByRole('alert')).toHaveTextContent('Chỉ nhận JPEG và PNG.');
    expect(screen.getByRole('img', { name: 'Ảnh xem trước' }).getAttribute('src')).toContain(
      CONTACT_SETTINGS.wechatQr.key,
    );
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();

    await user.click(button('Lưu'));

    await waitFor(() => expect(bodies[0]?.wechatQrImageId).toBe(CONTACT_SETTINGS.wechatQr.id));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('AC24 takes the image away', async () => {
    const bodies = captureSaves();
    const { user } = await renderForm();

    await user.click(button('Gỡ'));
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
    await user.click(button('Lưu'));

    await waitFor(() => expect(bodies[0]?.wechatQrImageId).toBeNull());
    expect(await screen.findByText('Chưa có mã QR')).toBeInTheDocument();
  });

  it('AC24 does not save a file refused where there is no image to keep', async () => {
    const bodies = captureSaves();
    const { user } = await renderForm();
    await user.click(button('Gỡ'));
    choose(imageFile('image/webp'));

    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Ảnh mã QR: Định dạng ảnh không hỗ trợ. Chỉ nhận JPEG và PNG. Hãy lưu lại ảnh dạng JPEG rồi tải lên.',
    ]);
    expect(bodies).toEqual([]);
  });
});

describe('the save', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC22 sends the whole form at once, says when it was saved, and takes what the api kept', async () => {
    const bodies = captureSaves();
    const { user } = await renderForm();
    fill('WhatsApp, +', ' 15555550199 ');
    await user.click(toggle('Zalo'));
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();

    await user.click(button('Lưu'));

    expect(await screen.findByText(/^Đã lưu lúc \d{2}:\d{2}$/)).toBeInTheDocument();
    expect(bodies).toEqual([
      {
        channels: {
          ...CONTACT_SETTINGS.channels,
          whatsapp: { value: '15555550199', isEnabled: true },
          zalo: { value: '15555550101', isEnabled: false },
        },
        wechatQrImageId: CONTACT_SETTINGS.wechatQr.id,
        openingMessages: CONTACT_SETTINGS.openingMessages,
        address: CONTACT_SETTINGS.address,
        mapEmbedUrl: CONTACT_SETTINGS.mapEmbedUrl,
        replyHours: CONTACT_SETTINGS.replyHours,
        version: 3,
      },
    ]);
    expect(field('WhatsApp, +')).toHaveValue('15555550199');
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();

    // The next save goes with the version of the first one.
    await user.click(button('Lưu'));
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]?.version).toBe(4);
  });

  it('keeps what is typed while a save runs', async () => {
    let answer: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    answerPut(async ({ request }) => {
      const body = (await request.json()) as Parameters<typeof savedContactSettings>[0];
      await held;
      return HttpResponse.json(savedContactSettings(body));
    });
    const { user } = await renderForm();
    fill('LINE', 'first');
    await user.click(button('Lưu'));
    expect(button('Đang lưu…')).toHaveAttribute('aria-disabled', 'true');
    fill('LINE', 'second');
    answer();

    expect(await screen.findByRole('button', { name: 'Lưu' })).toBeInTheDocument();
    expect(field('LINE')).toHaveValue('second');
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
  });

  it('"Hủy thay đổi" puts the saved form back', async () => {
    const { user } = await renderForm();
    fill('Địa chỉ', 'Elsewhere');
    fill('LINE', '@wrong');
    await user.click(button('Gỡ'));
    await user.click(button('Lưu'));
    await summaryLines();

    await user.click(button('Hủy thay đổi'));

    expect(field('Địa chỉ')).toHaveValue(CONTACT_SETTINGS.address);
    expect(field('LINE')).toHaveValue('lanterndrivers.test');
    expect(screen.getByRole('img', { name: 'Ảnh xem trước' })).toBeInTheDocument();
    expect(screen.queryByText(/chưa lưu\.$/)).not.toBeInTheDocument();
  });

  it('AC23 saves nothing with a wrong field: the summary takes the focus, and each link opens its field', async () => {
    const bodies = captureSaves();
    const result = await renderForm();
    const { user } = result;
    fill('WhatsApp, +', '');
    fill('Zalo, +', '0905555010');
    fill('Messenger, m.me/', 'lantern drivers');
    fill('KakaoTalk', '');
    fill('LINE', '@lantern');
    await user.click(toggle('LINE'));
    fill('Tin nhắn', '');
    await openTab(result, /^日本語/);
    fill('Tin nhắn', 'a'.repeat(301));
    fill('Địa chỉ', 'a'.repeat(201));
    fill('Vị trí trên bản đồ', 'https://www.google.com/search');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Đến' }), '05:30');

    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'WhatsApp: Kênh đang bật cần có số.',
      'Zalo: Chỉ gõ mã nước rồi số, 7 tới 15 chữ số.',
      'Messenger: ID chỉ gồm chữ, số, dấu chấm, gạch dưới và gạch nối.',
      'KakaoTalk: Kênh đang bật cần có ID.',
      'LINE: Kênh đang tắt nhưng ô có giá trị sai. Bật kênh để sửa hay xóa giá trị, rồi tắt lại.',
      'Tiếng Anh, Tin nhắn: Điền tin nhắn.',
      'Tiếng Nhật, Tin nhắn: Tin nhắn tối đa 300 ký tự.',
      'Địa chỉ: Địa chỉ tối đa 200 ký tự.',
      'Vị trí trên bản đồ: Dán link nhúng Google Maps (https://www.google.com/maps/embed…) hoặc mã "Nhúng bản đồ".',
      'Giờ trả lời, Đến: Giờ kết thúc phải sau giờ bắt đầu.',
    ]);
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(bodies).toEqual([]);
    expect(field('Zalo, +')).toBeInvalid();
    expect(field('Zalo, +')).toHaveAccessibleDescription(/7 tới 15 chữ số/);
    expect(screen.getByRole('tab', { name: /^English, .*có lỗi/ })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /^Tiếng Anh, Tin nhắn/ }));
    expect(field('Tin nhắn')).toHaveFocus();
    expect(screen.getByRole('tab', { name: /^English/ })).toHaveAttribute('aria-selected', 'true');
    // The field of a channel that is off takes no focus: its switch does.
    await user.click(screen.getByRole('link', { name: /^LINE: / }));
    expect(toggle('LINE')).toHaveFocus();
    await user.click(screen.getByRole('link', { name: /^Giờ trả lời, Đến/ }));
    expect(screen.getByRole('combobox', { name: 'Đến' })).toHaveFocus();
  });

  it('AC23 drops an error as soon as its field is right', async () => {
    const { user } = await renderForm();
    fill('WhatsApp, +', '');
    await user.click(button('Lưu'));
    await summaryLines();

    fill('WhatsApp, +', '15555550100');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(field('WhatsApp, +')).toBeValid();
  });

  it('AC23 puts the errors of the api on their fields', async () => {
    answerPut(() =>
      HttpResponse.json(
        {
          status: 400,
          code: 'VALIDATION_FAILED',
          errors: [
            { field: 'mapEmbedUrl', rejectedValue: 'x', message: 'refused' },
            { field: 'version', rejectedValue: null, message: 'must not be null' },
          ],
        },
        { status: 400 },
      ),
    );
    const { user } = await renderForm();

    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      expect.stringMatching(/^Vị trí trên bản đồ: /),
      'Có dữ liệu chưa hợp lệ. Tải lại trang rồi thử lại.',
    ]);
    expect(field('Vị trí trên bản đồ')).toBeInvalid();
  });

  it('AC24 asks for the image again when the api no longer has it', async () => {
    answerPut(() =>
      HttpResponse.json(
        {
          status: 400,
          code: 'VALIDATION_FAILED',
          errors: [{ field: 'wechatQrImageId', rejectedValue: 'x', message: 'gone' }],
        },
        { status: 400 },
      ),
    );
    const { user } = await renderForm();

    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Ảnh mã QR: Ảnh đã chọn không còn dùng được. Hãy chọn lại ảnh.',
    ]);
    await user.click(screen.getByRole('link', { name: /^Ảnh mã QR/ }));
    expect(button('Chọn ảnh')).toHaveFocus();
  });

  it.each([
    [
      'a 409',
      () => HttpResponse.json({ status: 409, code: 'OPTIMISTIC_LOCK_CONFLICT' }, { status: 409 }),
      'Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.',
    ],
    [
      'a 403 (AC30)',
      () => HttpResponse.json({ status: 403, code: 'ACCESS_DENIED' }, { status: 403 }),
      'Tài khoản này không có quyền sửa kênh liên hệ.',
    ],
    ['no answer', () => HttpResponse.error(), 'Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa.'],
  ])('says what %s means, and keeps what was typed', async (_, resolver, words) => {
    answerPut(resolver);
    const { user } = await renderForm();
    fill('LINE', 'changed');

    await user.click(button('Lưu'));

    expect(await screen.findByRole('alert')).toHaveTextContent(words);
    expect(field('LINE')).toHaveValue('changed');
  });

  it('AC30 asks to sign in again when the session ended before the save', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerPut(() => new HttpResponse(null, { status: 401 }));
    const { user } = await renderForm();

    await user.click(button('Lưu'));

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('speaks English when the admin does', async () => {
    await renderForm();
    await testI18n.changeLanguage('en');

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Contact channels');
    expect(screen.getByRole('switch', { name: 'Turn on WhatsApp' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Try it: WhatsApp (opens a new tab)' }),
    ).toBeInTheDocument();
  });
});
