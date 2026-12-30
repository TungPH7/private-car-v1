import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@/config/paths';
import { type DriverInput, type UpdateDriverInput } from '@/features/fleet/api/drivers';
import { lastDrivingYear } from '@/features/fleet/model/driver-rules';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import {
  DEMO_AN,
  DEMO_CHI,
  DEMO_DUNG,
  NEW_DRIVER_ID,
  savedDriver,
  UPLOADED_IMAGE,
} from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import {
  act,
  fireEvent,
  renderWithRouter,
  type RenderResultWithStore,
  screen,
  waitFor,
  within,
} from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { DriverEditRoute } from './driver-edit-route';

// The form of a driver (ADM-FLT04; AC15, AC16, AC20 and AC22 of PCAR-154), in Vietnamese as its owner reads it. The
// driver is DEMO_AN unless a test says otherwise: shown on the web, with everything, in 6 languages. The layout at each
// width, and the web once saved, are the E2E's.

/** A test that fills the form takes a few seconds when the whole suite runs at once. */
const FORM_TIMEOUT_MS = 15_000;
const LIST_PATH = '*/v1/admin/drivers';
const PATH = '*/v1/admin/drivers/:driverId';

async function renderPage(driverId: string, language = 'vi') {
  await testI18n.changeLanguage(language);
  const router = createMemoryRouter(
    [
      { path: paths.fleetDrivers.path, element: <h1>The list</h1> },
      { path: paths.fleetDriver.path, element: <DriverEditRoute /> },
      { path: paths.accessDenied.path, element: <p>No access page</p> },
    ],
    { initialEntries: [paths.fleetDrivers.getHref(), paths.fleetDriver.getHref(driverId)] },
  );
  return { router, ...renderWithRouter(router) };
}

async function renderForm(driverId = DEMO_AN.id) {
  const result = await renderPage(driverId);
  await screen.findByRole('tablist', { name: 'Lời giới thiệu theo ngôn ngữ' });
  return result;
}

const renderNew = () => renderForm(paths.fleetDriver.newId);

/** Answers PUT and POST with the driver sent, saved, and keeps each body. */
function captureSaves() {
  const updated: UpdateDriverInput[] = [];
  const added: DriverInput[] = [];
  server.use(
    http.put(PATH, async ({ request, params }) => {
      const body = (await request.json()) as UpdateDriverInput;
      updated.push(body);
      return HttpResponse.json(savedDriver(String(params['driverId']), body));
    }),
    http.post(LIST_PATH, async ({ request }) => {
      const body = (await request.json()) as DriverInput;
      added.push(body);
      return HttpResponse.json(savedDriver(NEW_DRIVER_ID, body), { status: 201 });
    }),
  );
  return { updated, added };
}

function answerPut(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put(PATH, resolver));
}

/** A 400 of the api that names each wrong field; it never sends back a text about a driver (NFR10). */
function refuse(...fields: string[]) {
  answerPut(() =>
    HttpResponse.json(
      {
        code: 'VALIDATION_FAILED',
        status: 400,
        errors: fields.map((field) => ({ field, rejectedValue: null, message: 'wrong' })),
      },
      { status: 400 },
    ),
  );
}

const NAME = 'Tên gọi hiện trên web';
const YEAR = 'Lái xe từ năm';
const HIGHLIGHT = 'Câu nổi bật';
const INTRODUCTION = 'Giới thiệu';

/** A field of the form; of a text, the one of the language in view. */
function field(name: string) {
  return screen.getByRole<HTMLInputElement | HTMLTextAreaElement>('textbox', { name });
}

/** Sets a field at once: typing every character takes seconds. */
function fill(name: string, text: string) {
  fireEvent.change(field(name), { target: { value: text } });
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

const home = () => screen.getByRole('combobox', { name: 'Sống ở' });
const consent = () => screen.getByRole('checkbox', { name: /^Tài xế đồng ý hiện ảnh/ });
const language = (name: string) => screen.getByRole('checkbox', { name });
const shown = () => screen.getByRole('switch', { name: 'Hiện trên web' });
const openTab = ({ user }: Pick<RenderResultWithStore, 'user'>, name: RegExp) =>
  user.click(screen.getByRole('tab', { name }));

function choosePhoto(file: File) {
  fireEvent.change(screen.getByTestId('image-upload-input'), { target: { files: [file] } });
}

const PHOTO = () => new File(['photo'], 'demo.jpg', { type: 'image/jpeg' });

async function summaryLines(): Promise<string[]> {
  const title = await screen.findByText(/chưa lưu\.$/);
  return within(title.closest<HTMLElement>('.alert-summary')!)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
}

afterEach(() => {
  resetApiAuth();
});

describe('the page of a driver', () => {
  it('AC15 has the way back, the saved name, and whether the web shows the driver', async () => {
    await renderForm();

    expect(screen.getByRole('heading', { level: 1, name: 'Demo An' })).toBeInTheDocument();
    expect(screen.getByText('Hiện ở trang Tài xế của web.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tài xế' })).toHaveAttribute('href', '/fleet/drivers');
  });

  it('AC15 fills the form with what is saved', async () => {
    const page = await renderForm();

    expect(field(NAME)).toHaveValue('Demo An');
    expect(field(NAME)).toHaveAccessibleDescription(
      'Chỉ tên gọi, như "Minh". Không ghi số điện thoại riêng.',
    );
    expect(field(YEAR)).toHaveValue('2012');
    expect(field(YEAR)).toHaveAccessibleDescription('Web tự tính số năm.');
    expect(home()).toHaveDisplayValue('Huế');
    expect(
      within(home())
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Chọn nơi sống', 'Đà Nẵng', 'Hội An', 'Huế', 'Quảng Trị', 'Quảng Bình']);
    const speaks = within(screen.getByRole('group', { name: 'Nói được' }));
    expect(speaks.getAllByRole('checkbox').map((box) => (box as HTMLInputElement).checked)).toEqual(
      [true, true, false, false, false, false],
    );
    expect(speaks.getByText('日本語')).toHaveAttribute('lang', 'ja');
    expect(consent()).toBeChecked();
    expect(screen.getByText('Đã đồng ý ngày 01/12/2026.')).toBeInTheDocument();
    expect(shown()).toBeChecked();
    expect(screen.getByText('Đang hiện')).toBeInTheDocument();
    expect(field(HIGHLIGHT)).toHaveValue('Ask me where to stop.');
    expect(field(INTRODUCTION)).toHaveValue('I live in Hue.\nA sample profile.');
    await openTab(page, /^Tiếng Việt/);
    expect(field(HIGHLIGHT)).toHaveValue('Hỏi tôi chỗ dừng.');
    const preview = await screen.findByAltText('Ảnh xem trước');
    expect(preview).toHaveAttribute('src');
  });

  it('AC7 ticks a language only with both its texts', async () => {
    await renderForm(DEMO_CHI.id);

    expect(screen.getByRole('tab', { name: 'English, Có đủ hai ô' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '한국어, Chưa đủ hai ô' })).toBeInTheDocument();
  });

  it('AC15 opens hidden and empty for a new driver', async () => {
    await renderNew();

    expect(screen.getByRole('heading', { level: 1, name: 'Thêm tài xế' })).toBeInTheDocument();
    expect(screen.getByText('Đang ẩn trên web.')).toBeInTheDocument();
    expect(shown()).not.toBeChecked();
    expect(screen.getByText('Đang ẩn')).toBeInTheDocument();
    expect(field(NAME)).toHaveValue('');
    expect(consent()).not.toBeChecked();
    expect(screen.queryByText(/^Đã đồng ý ngày/)).not.toBeInTheDocument();
    expect(screen.getByText('Chưa có ảnh')).toBeInTheDocument();
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
  });

  it('AC22 has no button that deletes the driver', async () => {
    await renderForm();

    expect(screen.queryByRole('button', { name: /[Xx]óa/ })).not.toBeInTheDocument();
  });

  it.each([
    ['nobody has', 404, 'RESOURCE_NOT_FOUND'],
    ['is no id', 400, 'VALIDATION_FAILED'],
  ])('shows the Not found page for an id that %s', async (_why, status, code) => {
    server.use(http.get(PATH, () => HttpResponse.json({ code, status }, { status })));
    await renderPage('nobody');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tài xế' })).not.toBeInTheDocument();
  });

  it('shows a skeleton until the driver comes', async () => {
    server.use(http.get(PATH, () => delay('infinite')));
    await renderPage(DEMO_AN.id);

    expect(screen.getByLabelText('Đang tải tài xế')).toHaveAttribute('aria-busy', 'true');
  });

  it('says the driver did not load, and loads it again', async () => {
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 500 })));
    const { user } = await renderPage(DEMO_AN.id);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa tải được đội xe. Kiểm tra mạng rồi thử lại.',
    );

    server.resetHandlers();
    await user.click(button('Thử lại'));

    expect(await screen.findByRole('heading', { name: 'Demo An' })).toBeInTheDocument();
  });

  it('AC20 sends an account without the right to the No access page', async () => {
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 403 })));
    await renderPage(DEMO_AN.id);

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('AC20 asks to sign in again when the session has ended', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 401 })));
    await renderPage(DEMO_AN.id);

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('the save of a driver', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC15 saves the whole form at once, with the version it read', async () => {
    const { updated } = captureSaves();
    const page = await renderForm();
    fill(NAME, '  Demo An Hai ');
    fill(YEAR, '2010');
    await page.user.selectOptions(home(), 'Quảng Trị');
    await page.user.click(language('Français'));
    await page.user.click(language('English'));
    await openTab(page, /^한국어/);
    fill(INTRODUCTION, ' ');
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
    await page.user.click(button('Lưu'));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Demo An Hai' }),
    ).toBeInTheDocument();
    expect(updated).toEqual([
      {
        firstName: 'Demo An Hai',
        photoId: DEMO_AN.photo.id,
        drivingSince: 2010,
        homePlace: 'quang-tri',
        languages: ['vi', 'fr'],
        hasConsent: true,
        isVisible: true,
        translations: {
          ...DEMO_AN.translations,
          ko: { ...DEMO_AN.translations.ko, introduction: null },
        },
        version: DEMO_AN.version,
      },
    ]);
    expect(field(NAME)).toHaveValue('Demo An Hai');
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
    expect(screen.getByText(/^Đã lưu lúc/)).toBeInTheDocument();
  });

  it('AC14 adds a new driver with a name alone, then stays on the form at its own address', async () => {
    const { updated, added } = captureSaves();
    const { user, router } = await renderNew();
    fill(NAME, 'Demo Em');
    await user.click(button('Lưu'));

    expect(await screen.findByRole('heading', { level: 1, name: 'Demo Em' })).toBeInTheDocument();
    const nothing = { highlight: null, introduction: null };
    expect(added).toEqual([
      {
        firstName: 'Demo Em',
        photoId: null,
        drivingSince: null,
        homePlace: null,
        languages: [],
        hasConsent: false,
        isVisible: false,
        translations: {
          en: nothing,
          vi: nothing,
          ko: nothing,
          zh: nothing,
          ja: nothing,
          fr: nothing,
        },
      },
    ]);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/fleet/drivers/${NEW_DRIVER_ID}`),
    );

    // The next save is of the same driver, not of another one.
    fill(YEAR, '2015');
    await user.click(button('Lưu'));
    await waitFor(() => expect(updated).toHaveLength(1));
    expect(updated[0]).toMatchObject({ drivingSince: 2015, version: 1 });
    expect(added).toHaveLength(1);
  });

  it('keeps what is typed while a new driver is being saved', async () => {
    server.use(
      http.post(LIST_PATH, async ({ request }) => {
        await delay(100);
        const body = (await request.json()) as DriverInput;
        return HttpResponse.json(savedDriver(NEW_DRIVER_ID, body), { status: 201 });
      }),
    );
    const { user, router } = await renderNew();
    fill(NAME, 'Demo Em');
    await user.click(button('Lưu'));
    fill(YEAR, '2015');

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/fleet/drivers/${NEW_DRIVER_ID}`),
    );
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(field(YEAR)).toHaveValue('2015');
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
  });

  it('AC15 uploads a photo at once, holds the save meanwhile, and saves its id', async () => {
    const { updated } = captureSaves();
    let uploads = 0;
    server.use(
      http.post('*/v1/admin/driver-photos', async () => {
        uploads += 1;
        await delay(50);
        return HttpResponse.json(UPLOADED_IMAGE, { status: 201 });
      }),
    );
    const { user } = await renderForm();
    choosePhoto(PHOTO());
    expect(button('Lưu')).toHaveAttribute('aria-disabled', 'true');
    await waitFor(() => expect(button('Lưu')).not.toHaveAttribute('aria-disabled'));
    await user.click(button('Lưu'));

    await waitFor(() => expect(updated).toHaveLength(1));
    expect(updated[0]?.photoId).toBe(UPLOADED_IMAGE.id);
    expect(uploads).toBe(1);
  });

  it('AC15 says at each field what a driver needs before the web can show it, and saves nothing', async () => {
    const { updated } = captureSaves();
    const { user } = await renderForm(DEMO_DUNG.id);
    await user.click(shown());
    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Ảnh chân dung: Thêm ảnh trước khi hiện trên web.',
      'Lái xe từ năm: Điền năm bắt đầu lái.',
      'Sống ở: Chọn nơi sống.',
      'Nói được: Chọn ít nhất một ngôn ngữ.',
      'Ô đồng ý: Cần tài xế đồng ý trước khi hiện trên web.',
      'Tiếng Anh, Câu nổi bật: Điền câu nổi bật tiếng Anh.',
      'Tiếng Anh, Giới thiệu: Điền lời giới thiệu tiếng Anh.',
    ]);
    expect(updated).toEqual([]);
    expect(home()).toHaveAccessibleDescription('Chọn nơi sống.');
    expect(home()).toBeInvalid();
    expect(screen.getByRole('group', { name: 'Nói được' })).toHaveAccessibleDescription(
      'Chọn ít nhất một ngôn ngữ.',
    );
    expect(consent()).toHaveAccessibleDescription('Cần tài xế đồng ý trước khi hiện trên web.');
    expect(button('Chọn ảnh')).toHaveAccessibleDescription(/Thêm ảnh trước khi hiện trên web\.$/);
    expect(screen.getByRole('tab', { name: 'English, Chưa đủ hai ô, có lỗi' })).toBeInTheDocument();

    // Each error leaves once its field is right, and all of them once the driver stays hidden.
    await user.click(language('English'));
    expect(await summaryLines()).toHaveLength(6);
    await user.click(shown());
    expect(screen.queryByText(/chưa lưu\.$/)).not.toBeInTheDocument();
  });

  it('AC15 goes from the summary to each kind of field', async () => {
    const { user } = await renderForm(DEMO_DUNG.id);
    await user.click(shown());
    await openTab({ user }, /^Français/);
    await user.click(button('Lưu'));

    const go = async (line: RegExp) => user.click(await screen.findByRole('link', { name: line }));
    await go(/^Ảnh chân dung/);
    expect(button('Chọn ảnh')).toHaveFocus();
    await go(/^Nói được/);
    expect(language('English')).toHaveFocus();
    await go(/^Ô đồng ý/);
    expect(consent()).toHaveFocus();
    await go(/^Tiếng Anh, Câu nổi bật/);
    expect(screen.getByRole('tab', { name: /^English/ })).toHaveAttribute('aria-selected', 'true');
    expect(field(HIGHLIGHT)).toHaveFocus();
  });

  it.each([
    ['no name', NAME, ' ', 'Điền tên gọi.'],
    ['a name too long', NAME, 'a'.repeat(41), 'Tên gọi tối đa 40 ký tự.'],
    ['a digit in the name', NAME, 'Demo 2', 'Tên gọi không được có chữ số.'],
    ['a year too early', YEAR, '1959', `Điền năm từ 1960 đến ${String(lastDrivingYear())}.`],
    ['a highlight too long', HIGHLIGHT, 'a'.repeat(141), 'Câu nổi bật tối đa 140 ký tự.'],
    ['a phone number in the highlight', HIGHLIGHT, 'Call 090 123 4567', 'Không ghi số điện thoại.'],
    ['an introduction too long', INTRODUCTION, 'a'.repeat(601), 'Lời giới thiệu tối đa 600 ký tự.'],
    ['a phone number in the text', INTRODUCTION, '090.123.4567', 'Không ghi số điện thoại.'],
  ])('AC16 refuses %s, says why at the field, and saves nothing', async (_why, name, text, why) => {
    const { updated } = captureSaves();
    const { user } = await renderForm();
    fill(name, text);
    await user.click(button('Lưu'));

    expect(await summaryLines()).toHaveLength(1);
    expect(field(name)).toBeInvalid();
    expect(field(name).getAttribute('aria-describedby')).toContain('-error');
    expect(screen.getAllByText(why)).toHaveLength(1);
    expect(updated).toEqual([]);
  });

  it('AC16 keeps the photo in use when a file is refused, and says why', async () => {
    const { updated } = captureSaves();
    const { user } = await renderForm();
    choosePhoto(new File(['photo'], 'demo.webp', { type: 'image/webp' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Chỉ nhận JPEG và PNG.');
    expect(await screen.findByAltText('Ảnh xem trước')).toBeInTheDocument();

    await user.click(button('Lưu'));
    const lines = await summaryLines();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^Ảnh chân dung: .*Chỉ nhận JPEG và PNG\./);
    expect(updated).toEqual([]);

    await user.click(button('Hủy thay đổi'));
    await user.click(button('Lưu'));
    await waitFor(() => expect(updated).toHaveLength(1));
    expect(updated[0]?.photoId).toBe(DEMO_AN.photo.id);
  });

  it('AC16 counts each text against its limit, and says when it goes over', async () => {
    await renderForm();

    expect(field(HIGHLIGHT)).toHaveAccessibleDescription('21 / 140');
    fill(HIGHLIGHT, 'a'.repeat(141));
    expect(field(HIGHLIGHT)).toHaveAccessibleDescription('141 / 140 · Quá dài');
    expect(screen.getByText('Câu nổi bật dài quá 140 ký tự.')).toHaveAttribute('role', 'status');
    expect(field(INTRODUCTION)).toHaveAccessibleDescription('32 / 600');
  });

  it('AC16 keeps the highlight on one line, and the lines of the introduction', async () => {
    const { user } = await renderForm();
    fill(HIGHLIGHT, 'One\nline');
    expect(field(HIGHLIGHT)).toHaveValue('One line');
    await user.type(field(HIGHLIGHT), '{Enter}!');
    expect(field(HIGHLIGHT)).toHaveValue('One line!');
    await user.type(field(INTRODUCTION), '{Enter}!');
    expect(field(INTRODUCTION)).toHaveValue('I live in Hue.\nA sample profile.\n!');
  });

  it('AC22 hides the driver when the consent is taken back, says so, and saves it', async () => {
    const { updated } = captureSaves();
    const { user } = await renderForm();
    const why = 'Đã chuyển sang ẩn vì tài xế không còn đồng ý.';
    await user.click(consent());

    expect(shown()).not.toBeChecked();
    expect(screen.getByText(why)).toHaveAttribute('role', 'status');
    expect(screen.queryByText(/^Đã đồng ý ngày/)).not.toBeInTheDocument();
    await user.click(consent());
    expect(screen.queryByText(why)).not.toBeInTheDocument();
    expect(shown()).not.toBeChecked();
    await user.click(consent());
    await user.click(button('Lưu'));

    expect(await screen.findByText('Đang ẩn trên web.')).toBeInTheDocument();
    expect(updated[0]).toMatchObject({ hasConsent: false, isVisible: false });
  });

  it('keeps every change of two that come before the form draws again, as an autofill sends them', async () => {
    await renderForm();
    act(() => {
      shown().click();
      fill(NAME, 'Demo Ann');
      fill(YEAR, '2011');
    });

    expect(shown()).not.toBeChecked();
    expect(field(NAME)).toHaveValue('Demo Ann');
    expect(field(YEAR)).toHaveValue('2011');
  });

  it('AC22 empties the photo and the texts of a hidden driver', async () => {
    const { updated } = captureSaves();
    const { user } = await renderForm();
    await user.click(shown());
    await user.click(button('Gỡ ảnh'));
    fill(HIGHLIGHT, '');
    fill(INTRODUCTION, '');
    await user.click(button('Lưu'));

    await waitFor(() => expect(updated).toHaveLength(1));
    expect(updated[0]).toMatchObject({
      photoId: null,
      isVisible: false,
      translations: { en: { highlight: null, introduction: null } },
    });
  });

  it('puts back everything that is saved with "Hủy thay đổi"', async () => {
    const { user } = await renderForm();
    fill(NAME, '');
    await user.click(consent());
    await user.click(button('Gỡ ảnh'));
    await user.click(button('Lưu'));
    expect(await summaryLines()).toHaveLength(1);

    await user.click(button('Hủy thay đổi'));

    expect(field(NAME)).toHaveValue('Demo An');
    expect(consent()).toBeChecked();
    expect(shown()).toBeChecked();
    expect(await screen.findByAltText('Ảnh xem trước')).toBeInTheDocument();
    expect(screen.queryByText(/chưa lưu\.$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/không còn đồng ý/)).not.toBeInTheDocument();
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
  });

  it('AC16 puts the errors the api found at their fields, until the form changes', async () => {
    refuse('firstName', 'translations.ko.introduction', 'version');
    const { user } = await renderForm();
    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Tên gọi hiện trên web: Tên gọi không được có chữ số.',
      'Tiếng Hàn, Giới thiệu: Không ghi số điện thoại.',
      'Có dữ liệu chưa hợp lệ. Tải lại trang rồi thử lại.',
    ]);
    expect(screen.queryByText(/Chưa lưu được/)).not.toBeInTheDocument();
    fill(NAME, 'Demo Ann');
    expect(screen.queryByText(/chưa lưu\.$/)).not.toBeInTheDocument();
  });

  it('AC16 asks for another photo when the api no longer has the one chosen', async () => {
    refuse('photoId');
    const { user } = await renderForm();
    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Ảnh chân dung: Ảnh đã chọn không còn dùng được. Hãy chọn lại ảnh.',
    ]);
  });

  it.each([
    ['the server fails', 500, undefined, 'Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa.'],
    ['AC20 the right is gone', 403, undefined, 'Tài khoản này không có quyền sửa đội xe.'],
    [
      'the driver was saved elsewhere',
      409,
      'OPTIMISTIC_LOCK_CONFLICT',
      'Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.',
    ],
  ])('says why when %s, and keeps the text', async (_why, status, code, message) => {
    answerPut(() => HttpResponse.json({ code, status }, { status }));
    const { user } = await renderForm();
    fill(NAME, 'Demo Ann');
    await user.click(button('Lưu'));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(field(NAME)).toHaveValue('Demo Ann');
    await user.click(button('Hủy thay đổi'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC20 asks to sign in again when the session ended before the save, and says nothing else', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerPut(() => new HttpResponse(null, { status: 401 }));
    const { user } = await renderForm();
    fill(NAME, 'Demo Ann');
    await user.click(button('Lưu'));

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC15 asks before it leaves with unsaved changes', async () => {
    const { user } = await renderForm();
    fill(NAME, 'Demo Ann');

    await user.click(screen.getByRole('link', { name: 'Tài xế' }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' }),
    ).toBeInTheDocument();
    await user.click(button('Ở lại'));
    expect(field(NAME)).toHaveValue('Demo Ann');
    await user.click(screen.getByRole('link', { name: 'Tài xế' }));
    await user.click(button('Bỏ thay đổi'));

    expect(await screen.findByRole('heading', { name: 'The list' })).toBeInTheDocument();
  });
});
