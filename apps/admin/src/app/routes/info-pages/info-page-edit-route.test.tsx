import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@/config/paths';
import { type UpdateInfoPageInput } from '@/features/info-pages/api/info-pages';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { ABOUT_PAGE, CANCELLATION_PAGE, savedInfoPage } from '@/testing/api-fixtures';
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

import { InfoPageEditRoute } from './info-page-edit-route';

// The form of an information page (ADM-INFO02; AC18, AC19 and AC30 of PCAR-152), in Vietnamese as its owner reads it.
// The page is CANCELLATION_PAGE unless a test says otherwise: a text in English, Vietnamese, Korean and French, none in
// Chinese and Japanese. The layout at each width, and the web once saved, are the E2E's.

/** A test that fills the form takes a few seconds when the whole suite runs at once. */
const FORM_TIMEOUT_MS = 15_000;
const PATH = '*/v1/admin/info-pages/:page';
const WEB_URL = 'http://localhost:3000';

async function renderPage(page = 'cancellation-policy') {
  await testI18n.changeLanguage('vi');
  return renderWithRouter(
    createMemoryRouter(
      [
        { path: paths.infoPages.path, element: <h1>The list</h1> },
        { path: paths.infoPage.path, element: <InfoPageEditRoute /> },
        { path: paths.accessDenied.path, element: <p>No access page</p> },
      ],
      { initialEntries: [paths.infoPages.getHref(), paths.infoPage.getHref(page)] },
    ),
  );
}

async function renderForm(page?: string) {
  const result = await renderPage(page);
  await screen.findByRole('tablist', { name: 'Nội dung theo ngôn ngữ' });
  return result;
}

/** Answers PUT with the page it was sent, saved, and keeps each body. */
function captureSaves(contentUpdatedAt?: string) {
  const bodies: UpdateInfoPageInput[] = [];
  server.use(
    http.put(PATH, async ({ request, params }) => {
      const body = (await request.json()) as UpdateInfoPageInput;
      bodies.push(body);
      return HttpResponse.json(savedInfoPage(String(params['page']), body, contentUpdatedAt));
    }),
  );
  return bodies;
}

function answerPut(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put(PATH, resolver));
}

const TITLE = 'Tiêu đề trang (H1)';
const DESCRIPTION = 'Mô tả cho Google';
const BODY = 'Nội dung';

/** A field of the language in view. */
function field(name: string) {
  return screen.getByRole<HTMLTextAreaElement>('textbox', { name });
}

/** Sets a field at once: typing every character takes seconds. */
function fill(name: string, text: string) {
  fireEvent.change(field(name), { target: { value: text } });
}

function openTab({ user }: RenderResultWithStore, language: RegExp) {
  return user.click(screen.getByRole('tab', { name: language }));
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

function card(name: string) {
  return screen.getByRole('region', { name });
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

describe('the page of an information page', () => {
  it('AC18 has the way back, the name of the page, where the web shows it and a link to it', async () => {
    await renderForm();

    expect(screen.getByRole('heading', { level: 1, name: 'Chính sách hủy' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Trang thông tin' })).toHaveAttribute('href', '/pages');
    expect(screen.getByText('/cancellation-policy').parentElement).toHaveTextContent(
      'Hiện ở /cancellation-policy và trong footer của web.',
    );
    const web = await screen.findByRole('link', {
      name: 'Xem trên web: Chính sách hủy (mở tab mới)',
    });
    expect(web).toHaveAttribute('href', `${WEB_URL}/en/cancellation-policy`);
    expect(web).toHaveAttribute('target', '_blank');
  });

  it('has no link to the web where the admin has none', async () => {
    server.use(http.get('*/runtime-config.json', () => HttpResponse.json({ webUrl: '' })));
    await renderForm();

    expect(screen.queryByRole('link', { name: /Xem trên web/ })).not.toBeInTheDocument();
  });

  it.each(['faq', 'contact', 'toString'])('has no page for the code %s', async (code) => {
    await renderPage(code);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Không tìm thấy trang');
  });

  it('shows a skeleton until the page comes', async () => {
    server.use(http.get(PATH, () => delay('infinite')));
    await renderPage();

    expect(screen.getByLabelText('Đang tải trang')).toHaveAttribute('aria-busy', 'true');
  });

  it('says the page did not load, and loads it again', async () => {
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 500 })));
    const { user } = await renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được trang này.');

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

describe('the form of an information page', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC18 opens on English, with a tab per language that says whether it has a text', async () => {
    const result = await renderForm();

    expect(screen.getAllByRole('tab').map((tab) => tab.getAttribute('aria-label'))).toEqual([
      'English, Đã có nội dung',
      'Tiếng Việt, Đã có nội dung',
      '한국어, Đã có nội dung',
      '中文, Chưa có nội dung',
      '日本語, Chưa có nội dung',
      'Français, Đã có nội dung',
    ]);
    expect(field(TITLE)).toHaveValue('Cancellation policy');
    expect(field(BODY)).toHaveValue(CANCELLATION_PAGE.translations.en.body);
    await openTab(result, /^Tiếng Việt/);
    expect(field(TITLE)).toHaveValue('Chính sách hủy');
    await openTab(result, /^日本語/);
    expect(field(BODY)).toHaveValue('');
  });

  it('AC18 counts the languages with a saved text beside the form, and says what the others do on the web', async () => {
    const result = await renderForm();
    await openTab(result, /^日本語/);
    fill(TITLE, 'キャンセル');
    fill(DESCRIPTION, '無料。');
    fill(BODY, '本文');

    const languages = within(card('Ngôn ngữ'));
    expect(languages.getByText('4 trên 6 ngôn ngữ có nội dung.')).toBeInTheDocument();
    expect(languages.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'EnglishCó nội dung',
      'Tiếng ViệtCó nội dung',
      '한국어Có nội dung',
      '中文Chưa có',
      '日本語Chưa có',
      'FrançaisCó nội dung',
    ]);
    // The tab follows what is typed.
    expect(screen.getByRole('tab', { name: '日本語, Đã có nội dung' })).toBeInTheDocument();
  });

  it('AC18 says what the web shows as the date of the update of a policy, the day in Vietnam', async () => {
    server.use(
      http.get(PATH, () =>
        HttpResponse.json({ ...CANCELLATION_PAGE, contentUpdatedAt: '2026-12-26T18:30:00Z' }),
      ),
    );
    await renderForm();

    expect(within(card('Ngày cập nhật')).getByText('27/12/2026')).toBeInTheDocument();
  });

  it('AC6 has the image of About us, and no date of update there', async () => {
    server.use(http.get(PATH, () => HttpResponse.json(ABOUT_PAGE)));
    await renderForm('about');

    const image = within(card('Ảnh của trang'));
    expect(image.getByText('Web cắt 4:5 trên desktop, 4:3 trên mobile.')).toBeInTheDocument();
    expect(image.getByRole('img').getAttribute('src')).toContain(ABOUT_PAGE.image.key);
    expect(screen.queryByRole('region', { name: 'Ngày cập nhật' })).not.toBeInTheDocument();
    expect(field(BODY)).toHaveAccessibleDescription(/câu dẫn dưới tiêu đề/);
  });

  it('has no image on a page that shows none', async () => {
    await renderForm();

    expect(screen.queryByRole('region', { name: 'Ảnh của trang' })).not.toBeInTheDocument();
    expect(field(BODY)).toHaveAccessibleDescription(/On this page/);
  });

  it('AC18 says which languages changed, and "Hủy thay đổi" puts the saved text back', async () => {
    const result = await renderForm();
    expect(screen.queryByRole('button', { name: 'Hủy thay đổi' })).not.toBeInTheDocument();

    fill(TITLE, 'Changed');
    await openTab(result, /^Français/);
    fill(TITLE, 'Changé');
    expect(screen.getByText('Có thay đổi chưa lưu ở EN, FR')).toBeInTheDocument();
    await result.user.click(button('Hủy thay đổi'));

    expect(field(TITLE)).toHaveValue('Politique d’annulation');
    await openTab(result, /^English/);
    expect(field(TITLE)).toHaveValue('Cancellation policy');
    expect(screen.queryByText(/Có thay đổi chưa lưu/)).not.toBeInTheDocument();
  });

  it('AC18 saves every language at once, says when, and takes what the api kept', async () => {
    const savedAt = '2026-12-27T03:42:00Z';
    const bodies = captureSaves(savedAt);
    const result = await renderForm();
    await openTab(result, /^Tiếng Việt/);
    fill(BODY, '## Hủy miễn phí\nHủy tới 12 giờ trước giờ đón.  \n');

    await result.user.click(button('Lưu'));

    expect(await screen.findByText(/^Đã lưu lúc \d{2}:\d{2}$/)).toBeInTheDocument();
    expect(bodies).toEqual([
      {
        imageId: null,
        translations: {
          ...CANCELLATION_PAGE.translations,
          vi: {
            ...CANCELLATION_PAGE.translations.vi,
            body: '## Hủy miễn phí\nHủy tới 12 giờ trước giờ đón.',
          },
        },
        version: 3,
      },
    ]);
    expect(field(BODY)).toHaveValue('## Hủy miễn phí\nHủy tới 12 giờ trước giờ đón.');
    expect(within(card('Ngày cập nhật')).getByText('27/12/2026')).toBeInTheDocument();
    expect(screen.queryByText(/Có thay đổi chưa lưu/)).not.toBeInTheDocument();

    // The next save goes with the version of the first one.
    await result.user.click(button('Lưu'));
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]?.version).toBe(4);
  });

  it('AC5 saves a language that had no text, and the languages card counts it', async () => {
    const bodies = captureSaves();
    const result = await renderForm();
    await openTab(result, /^日本語/);
    fill(TITLE, 'キャンセルポリシー');
    fill(DESCRIPTION, '24時間前まで無料。');
    fill(BODY, '## 無料');

    await result.user.click(button('Lưu'));

    expect(await screen.findByText('5 trên 6 ngôn ngữ có nội dung.')).toBeInTheDocument();
    expect(bodies[0]?.translations.ja).toEqual({
      title: 'キャンセルポリシー',
      seoDescription: '24時間前まで無料。',
      body: '## 無料',
    });
    expect(bodies[0]?.translations.zh).toBeNull();
  });

  it('keeps what is typed while a save runs', async () => {
    let answer: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    answerPut(async ({ request }) => {
      const body = (await request.json()) as UpdateInfoPageInput;
      await held;
      return HttpResponse.json(savedInfoPage('cancellation-policy', body));
    });
    const { user } = await renderForm();
    fill(TITLE, 'First');
    await user.click(button('Lưu'));
    expect(button('Đang lưu…')).toHaveAttribute('aria-disabled', 'true');
    fill(TITLE, 'Second');
    answer();

    expect(await screen.findByRole('button', { name: 'Lưu' })).toBeInTheDocument();
    expect(field(TITLE)).toHaveValue('Second');
    expect(screen.getByText('Có thay đổi chưa lưu ở EN')).toBeInTheDocument();
  });

  it('AC19 saves nothing with a wrong field: the summary takes the focus, and each link opens its field', async () => {
    const bodies = captureSaves();
    const result = await renderForm();
    fill(TITLE, ' ');
    await openTab(result, /^日本語/);
    fill(TITLE, 'キャンセル');
    fill(BODY, '本文');
    await openTab(result, /^Français/);
    fill(BODY, 'Voir [ici](javascript:void).');
    await result.user.click(button('Xem trước'));

    await result.user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Tiếng Anh, Tiêu đề trang (H1): Điền tiêu đề tiếng Anh.',
      'Tiếng Nhật, Mô tả cho Google: Điền đủ tiêu đề, mô tả và nội dung, hoặc để trống cả ba.',
      'Tiếng Pháp, Nội dung: Link chỉ nhận /đường-dẫn, https:// hay mailto:.',
    ]);
    expect(screen.getByText('Có 3 lỗi, chưa lưu.').closest('.alert-summary')).toHaveFocus();
    expect(bodies).toEqual([]);

    await result.user.click(screen.getByRole('link', { name: /^Tiếng Nhật/ }));
    expect(field(DESCRIPTION)).toHaveFocus();
    // From the preview, the link of a text comes back to writing it.
    await result.user.click(screen.getByRole('link', { name: /^Tiếng Pháp/ }));
    expect(field(BODY)).toHaveFocus();
    expect(field(BODY)).toBeInvalid();
    expect(field(BODY)).toHaveAccessibleDescription(/Link chỉ nhận/);
    expect(screen.getByRole('tab', { name: 'Français, Đã có nội dung, có lỗi' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // An error leaves once its field is right.
    fill(BODY, 'Voir [ici](/contact).');
    expect(field(BODY)).toBeValid();
    expect(await summaryLines()).toHaveLength(2);
  });

  it('AC19 counts the characters of the description, says when it is too long, and refuses to save it', async () => {
    const bodies = captureSaves();
    const { user } = await renderForm();
    fill(DESCRIPTION, 'a'.repeat(160));
    expect(screen.getByText('160 / 160')).not.toHaveClass('field__counter--over');

    fill(DESCRIPTION, 'a'.repeat(161));
    expect(screen.getByText('161 / 160 · Quá dài')).toHaveClass('field__counter--over');
    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual(['Tiếng Anh, Mô tả cho Google: Mô tả tối đa 160 ký tự.']);
    expect(bodies).toEqual([]);
  });

  it('AC19 puts the errors the api found at their fields', async () => {
    answerPut(() =>
      HttpResponse.json(
        {
          code: 'VALIDATION_FAILED',
          status: 400,
          errors: [
            { field: 'translations.vi.title', message: 'too long', rejectedValue: 'x' },
            { field: 'version', message: 'missing', rejectedValue: null },
          ],
        },
        { status: 400 },
      ),
    );
    const { user } = await renderForm();
    fill(TITLE, 'Changed');
    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Tiếng Việt, Tiêu đề trang (H1): Tiêu đề tối đa 120 ký tự.',
      'Có dữ liệu chưa hợp lệ. Tải lại trang rồi thử lại.',
    ]);
    expect(screen.queryByText(/Chưa lưu được/)).not.toBeInTheDocument();
  });

  it.each([
    ['the server fails', 500, undefined, 'Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa.'],
    ['AC30 the right is gone', 403, undefined, 'Tài khoản này không có quyền sửa trang.'],
    [
      'the page was saved elsewhere',
      409,
      'OPTIMISTIC_LOCK_CONFLICT',
      'Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.',
    ],
  ])('says why when %s, and keeps the text', async (_why, status, code, message) => {
    answerPut(() => HttpResponse.json({ code, status }, { status }));
    const { user } = await renderForm();
    fill(TITLE, 'Changed');
    await user.click(button('Lưu'));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(field(TITLE)).toHaveValue('Changed');
    await user.click(button('Hủy thay đổi'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC30 asks to sign in again when the session ended before the save, and says nothing else', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerPut(() => new HttpResponse(null, { status: 401 }));
    const { user } = await renderForm();
    fill(TITLE, 'Changed');
    await user.click(button('Lưu'));

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC18 asks before it leaves with unsaved changes', async () => {
    const { user } = await renderForm();
    fill(TITLE, 'Changed');

    await user.click(screen.getByRole('link', { name: 'Trang thông tin' }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' }),
    ).toBeInTheDocument();
    await user.click(button('Ở lại'));
    expect(field(TITLE)).toHaveValue('Changed');
    await user.click(screen.getByRole('link', { name: 'Trang thông tin' }));
    await user.click(button('Bỏ thay đổi'));

    expect(await screen.findByRole('heading', { name: 'The list' })).toBeInTheDocument();
  });

  it('AC6 saves the image of About us, and asks for another one when the api no longer has it', async () => {
    server.use(http.get(PATH, () => HttpResponse.json(ABOUT_PAGE)));
    const { user } = await renderForm('about');
    await user.click(button('Xóa ảnh'));
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
    await user.click(button('Hủy thay đổi'));
    expect(within(card('Ảnh của trang')).getByRole('img')).toBeInTheDocument();

    const bodies = captureSaves();
    await user.click(button('Lưu'));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.imageId).toBe(ABOUT_PAGE.image.id);

    answerPut(() =>
      HttpResponse.json(
        {
          code: 'VALIDATION_FAILED',
          status: 400,
          errors: [{ field: 'imageId', message: 'unknown', rejectedValue: ABOUT_PAGE.image.id }],
        },
        { status: 400 },
      ),
    );
    await user.click(button('Lưu'));
    const [line] = await summaryLines();
    expect(line).toMatch(/^Ảnh: /);
    await user.click(screen.getByRole('link', { name: /^Ảnh: / }));
    expect(button('Chọn ảnh')).toHaveFocus();
  });
});
