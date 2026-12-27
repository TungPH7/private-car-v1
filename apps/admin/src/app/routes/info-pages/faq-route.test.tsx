import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter, Link } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@/config/paths';
import { type FaqItemInput, type FaqListInput } from '@/features/faq/api/faq';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { FAQ_ITEMS, faqItem, savedFaqItem } from '@/testing/api-fixtures';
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

import { FaqRoute } from './faq-route';

// The FAQ page (ADM-INFO03; AC20, AC21 and AC30 of PCAR-152), in Vietnamese as its owner reads it unless a test says
// otherwise. The list is FAQ_ITEMS: three questions of "Đặt xe", two of "Giá và thanh toán" (the second off the web), one
// of "Đón sân bay", none of "Hủy và thay đổi". The layout at each width, and the web once saved, are the E2E's.

/** A test that fills the dialog takes a few seconds when the whole suite runs at once. */
const FORM_TIMEOUT_MS = 15_000;
const ITEMS_PATH = '*/v1/admin/faq-items';
const ITEM_PATH = '*/v1/admin/faq-items/:itemId';
const LIST_PATH = '*/v1/admin/faq-list';

const BOOK = 'Làm sao để đặt xe?';
const AHEAD = 'Nên đặt trước bao lâu?';
/** Only in English. */
const TODAY = 'Can I book for today?';
const PER_PERSON = 'Giá tính theo người hay theo xe?';
const PAY = 'Trả tiền thế nào?';
const MEET = 'Tài xế đón ở đâu?';
const ALL = [BOOK, AHEAD, TODAY, PER_PERSON, PAY, MEET];

const [FIRST, SECOND, THIRD, FOURTH, FIFTH, SIXTH] = FAQ_ITEMS.items.map(({ id }) => id);

type Page = RenderResultWithStore;

async function renderPage(language = 'vi') {
  await testI18n.changeLanguage(language);
  return renderWithRouter(
    createMemoryRouter(
      [
        {
          path: paths.faq.path,
          element: (
            <>
              <FaqRoute />
              <Link to={paths.places.getHref()}>Another page</Link>
            </>
          ),
        },
        { path: paths.places.path, element: <h1>The places</h1> },
        { path: paths.accessDenied.path, element: <p>No access page</p> },
      ],
      { initialEntries: [paths.faq.getHref()] },
    ),
  );
}

async function renderList() {
  const page = await renderPage();
  await screen.findByRole('list', { name: 'Câu hỏi' });
  return page;
}

function answerList(items: unknown[]) {
  server.use(http.get(ITEMS_PATH, () => HttpResponse.json({ items })));
}

function problem(status: number, code: string, errors?: unknown[]) {
  return HttpResponse.json({ status, code, errors }, { status });
}

/** Answers PUT faq-list with 204 and keeps each body; the list then reads back what was saved, each version one more. */
function captureListSaves() {
  const bodies: FaqListInput[] = [];
  server.use(
    http.put(LIST_PATH, async ({ request }) => {
      const body = (await request.json()) as FaqListInput;
      bodies.push(body);
      answerList(
        body.items.map(({ id, isVisible, version }) => ({
          ...FAQ_ITEMS.items.find((item) => item.id === id),
          isVisible,
          version: version + 1,
        })),
      );
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return bodies;
}

/** Answers POST and PUT faq-items with the question sent, saved, and keeps each body. */
function captureItemSaves() {
  const saves: { id: string | undefined; body: FaqItemInput & { version?: number } }[] = [];
  const save = async (request: Request, id?: string) => {
    const body = (await request.json()) as FaqItemInput & { version?: number };
    saves.push({ id, body });
    return savedFaqItem(id ?? '01970000-0000-7000-8000-000000001099', body);
  };
  server.use(
    http.post(ITEMS_PATH, async ({ request }) =>
      HttpResponse.json(await save(request), { status: 201 }),
    ),
    http.put(ITEM_PATH, async ({ request, params }) =>
      HttpResponse.json(await save(request, String(params['itemId']))),
    ),
  );
  return saves;
}

/** The questions on screen, in order, by their titles. */
function questions(): string[] {
  return screen
    .queryAllByRole('switch', { name: /^Hiện câu hỏi .* trên web$/ })
    .map((toggle) =>
      (toggle.getAttribute('aria-label') ?? '').replace(/^Hiện câu hỏi (.*) trên web$/, '$1'),
    );
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const up = (question: string) => button(`Chuyển câu ${question} lên`);
const down = (question: string) => button(`Chuyển câu ${question} xuống`);
const visible = (question: string) =>
  screen.getByRole('switch', { name: `Hiện câu hỏi ${question} trên web` });
const saveList = () => button('Lưu');

/** Opens the dialog of a question. */
async function openQuestion({ user }: Page, question: string) {
  await user.click(button(`Sửa câu hỏi ${question}`));
  return screen.getByRole('dialog', { name: 'Sửa câu hỏi' });
}

/** Opens the dialog of a new question from the head of the page. */
async function openNew({ user }: Page) {
  await user.click(button('Thêm câu hỏi'));
  return screen.getByRole('dialog', { name: 'Thêm câu hỏi' });
}

/** Sets a field of the language in view at once: typing every character takes seconds. */
function fill(dialog: HTMLElement, name: 'Câu hỏi' | 'Trả lời', text: string) {
  fireEvent.change(within(dialog).getByRole('textbox', { name }), { target: { value: text } });
}

function openTab({ user }: Page, dialog: HTMLElement, name: RegExp) {
  return user.click(within(dialog).getByRole('tab', { name }));
}

function press({ user }: Page, dialog: HTMLElement, name: string) {
  return user.click(within(dialog).getByRole('button', { name }));
}

afterEach(() => {
  resetApiAuth();
});

describe('the list of the FAQ page', () => {
  it('AC20 lists every question by group, each with its text in the other language, hidden ones included', async () => {
    await renderList();

    expect(questions()).toEqual(ALL);
    const rows = within(screen.getByRole('list', { name: 'Câu hỏi' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Đặt xe · How do I book a car?');
    expect(within(rows[0]!).getByText('How do I book a car?')).toHaveAttribute('lang', 'en');
    expect(screen.getAllByRole('switch').map((toggle) => toggle.ariaChecked)).toEqual([
      'true',
      'true',
      'true',
      'true',
      'false',
      'true',
    ]);
  });

  it('names a question with no Vietnamese text by its English one, and marks its language', async () => {
    await renderList();

    expect(screen.getByText(TODAY)).toHaveAttribute('lang', 'en');
    expect(screen.getByText(TODAY).closest('li')).toHaveTextContent(/Đặt xeEN/);
    expect(screen.getByText(BOOK)).not.toHaveAttribute('lang');
  });

  it('AC20 says in words which languages of a question have a text and which have none', async () => {
    await renderList();
    const [first] = within(screen.getByRole('list', { name: 'Câu hỏi' })).getAllByRole('listitem');

    expect(within(first!).getByRole('img')).toHaveAccessibleName(
      'Đã có nội dung: English, Tiếng Việt, Français; chưa có: 한국어, 中文, 日本語',
    );
  });

  it('has the title and the tabs of the Information pages, the FAQ in view with its count', async () => {
    await renderList();

    expect(screen.getByRole('heading', { level: 1, name: 'Trang thông tin' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Câu hỏi thường gặp, 6 câu hỏi' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Trang' })).toHaveAttribute('href', '/pages');
  });

  it('AC20 filters by group, each with its count, and says how many questions are left', async () => {
    const { user } = await renderList();
    const filter = screen.getByRole('group', { name: 'Lọc theo nhóm' });

    expect(
      within(filter)
        .getAllByRole('button')
        .map((chip) => chip.textContent),
    ).toEqual([
      'Tất cả 6',
      'Đặt xe 3',
      'Giá và thanh toán 2',
      'Đón sân bay 1',
      'Hủy và thay đổi 0',
    ]);
    await user.click(within(filter).getByRole('button', { name: 'Giá và thanh toán 2' }));

    expect(questions()).toEqual([PER_PERSON, PAY]);
    expect(within(filter).getByRole('button', { pressed: true })).toHaveTextContent(
      'Giá và thanh toán',
    );
    expect(screen.getByText('2 câu hỏi')).toHaveAttribute('role', 'status');

    await user.click(within(filter).getByRole('button', { name: 'Tất cả 6' }));
    expect(questions()).toEqual(ALL);
  });

  it('says a group has no question yet, and offers to add one', async () => {
    const { user } = await renderList();
    await user.click(button('Hủy và thay đổi 0'));

    expect(screen.getByText('Nhóm này chưa có câu hỏi.')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Thêm câu hỏi' })[1]!);
    expect(screen.getByRole('dialog', { name: 'Thêm câu hỏi' })).toHaveAttribute('open');
  });

  it('says there is no question yet', async () => {
    answerList([]);
    await renderPage();

    expect(await screen.findByText('Chưa có câu hỏi nào.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Thêm câu hỏi' })).toHaveLength(2);
  });

  it('takes no more than 60 questions', async () => {
    answerList(
      Array.from({ length: 60 }, (_, index) =>
        faqItem(index + 1, 'booking', { en: [`Question ${String(index + 1)}`, 'Yes.'] }),
      ),
    );
    const { user } = await renderList();

    const add = button('Đã đủ 60 câu hỏi');
    expect(add).toHaveAttribute('aria-disabled', 'true');
    await user.click(add);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('speaks English, with the Vietnamese question under each', async () => {
    await renderPage('en');

    const list = await screen.findByRole('list', { name: 'Questions' });
    const [first] = within(list).getAllByRole('listitem');
    expect(first).toHaveTextContent('Booking · Làm sao để đặt xe?');
    expect(within(first!).getByText(BOOK)).toHaveAttribute('lang', 'vi');
  });

  it('says it is loading until the questions come, and adds none meanwhile', async () => {
    server.use(http.get(ITEMS_PATH, () => delay('infinite')));
    await renderPage();

    expect(screen.getByLabelText('Đang tải danh sách câu hỏi')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Câu hỏi' })).toHaveAttribute('aria-busy', 'true');
    expect(button('Thêm câu hỏi')).toHaveAttribute('aria-disabled', 'true');
  });

  it('says the questions did not load, and loads them again', async () => {
    server.use(http.get(ITEMS_PATH, () => new HttpResponse(null, { status: 500 })));
    const { user } = await renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa tải được danh sách câu hỏi. Kiểm tra mạng rồi thử lại.',
    );

    server.resetHandlers();
    await user.click(button('Thử lại'));

    await waitFor(() => expect(questions()).toEqual(ALL));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC30 sends an account without the right to the No access page', async () => {
    server.use(http.get(ITEMS_PATH, () => new HttpResponse(null, { status: 403 })));
    await renderPage();

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('AC30 asks to sign in again when the session has ended', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    server.use(http.get(ITEMS_PATH, () => new HttpResponse(null, { status: 401 })));
    await renderPage();

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('the order and the switches of the FAQ', () => {
  it('AC20 moves a question inside its group, keeps the focus on the button and says the new place', async () => {
    const { user } = await renderList();

    await user.click(up(TODAY));

    expect(questions()).toEqual([BOOK, TODAY, AHEAD, PER_PERSON, PAY, MEET]);
    expect(up(TODAY)).toHaveFocus();
    expect(
      screen.getByText(`Câu ${TODAY}: vị trí 2 trên 3 trong nhóm Đặt xe.`),
    ).toBeInTheDocument();

    await user.click(down(TODAY));
    expect(questions()).toEqual(ALL);
  });

  it('AC20 stops a question at the ends of its group', async () => {
    const { user } = await renderList();

    for (const end of [up(BOOK), down(TODAY), up(PER_PERSON), down(PAY), up(MEET), down(MEET)]) {
      expect(end).toHaveAttribute('aria-disabled', 'true');
      await user.click(end);
    }

    expect(questions()).toEqual(ALL);
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
  });

  it('AC20 saves the order and the switches together, every question with the version on screen', async () => {
    const saves = captureListSaves();
    const { user, store } = await renderList();
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument();

    await user.click(down(BOOK));
    await user.click(visible(PAY));
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
    await user.click(saveList());

    await waitFor(() => expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument());
    expect(saves).toEqual([
      {
        items: [SECOND, FIRST, THIRD, FOURTH, FIFTH, SIXTH].map((id) => ({
          id,
          isVisible: true,
          version: 1,
        })),
      },
    ]);
    expect(questions()).toEqual([AHEAD, BOOK, TODAY, PER_PERSON, PAY, MEET]);
    expect(store.getState().ui.savedAt).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Câu hỏi' })).toHaveFocus();
  });

  it('sends the new versions with the next save', async () => {
    const saves = captureListSaves();
    const { user } = await renderList();

    await user.click(visible(PAY));
    await user.click(saveList());
    await waitFor(() => expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument());
    // The list with the new versions comes a moment later.
    await waitFor(() => expect(saves).toHaveLength(1));
    await user.click(visible(BOOK));
    await user.click(saveList());

    await waitFor(() => expect(saves).toHaveLength(2));
    expect(saves[1]?.items.map(({ version }) => version)).toEqual([2, 2, 2, 2, 2, 2]);
  });

  it('puts the saved order and switches back with "Hủy thay đổi"', async () => {
    const { user } = await renderList();
    await user.click(down(BOOK));
    await user.click(visible(MEET));

    await user.click(button('Hủy thay đổi'));

    expect(questions()).toEqual(ALL);
    expect(visible(MEET)).toBeChecked();
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
  });

  it('keeps the changes and says why when the save fails', async () => {
    server.use(http.put(LIST_PATH, () => HttpResponse.error()));
    const { user } = await renderList();
    await user.click(visible(MEET));
    await user.click(saveList());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa.',
    );
    expect(visible(MEET)).not.toBeChecked();

    await user.click(visible(BOOK));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC20 says the list changed elsewhere, keeps the changes, and reloads the list when asked', async () => {
    server.use(http.put(LIST_PATH, () => problem(409, 'FAQ_LIST_STALE')));
    const { user } = await renderList();
    await user.click(down(BOOK));
    await user.click(saveList());

    expect(await screen.findByRole('alert')).toHaveTextContent('Danh sách đã đổi ở nơi khác');
    expect(questions()[0]).toBe(AHEAD);

    answerList(FAQ_ITEMS.items.slice(0, 5));
    await user.click(button('Tải lại'));

    await waitFor(() => expect(questions()).toEqual(ALL.slice(0, 5)));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the changes when the list does not reload', async () => {
    server.use(http.put(LIST_PATH, () => problem(409, 'FAQ_LIST_STALE')));
    const { user } = await renderList();
    await user.click(down(BOOK));
    await user.click(saveList());
    await screen.findByRole('alert');

    let reads = 0;
    server.use(
      http.get(ITEMS_PATH, () => {
        reads += 1;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    await user.click(button('Tải lại'));

    await waitFor(() => expect(reads).toBe(1));
    expect(questions()[0]).toBe(AHEAD);
    expect(button('Tải lại')).toBeInTheDocument();
  });

  it('AC30 says an account may not save, and sends an ended session to sign in', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    server.use(http.put(LIST_PATH, () => new HttpResponse(null, { status: 403 })));
    const { user } = await renderList();
    await user.click(visible(MEET));
    await user.click(saveList());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tài khoản này không có quyền sửa câu hỏi.',
    );

    server.use(http.put(LIST_PATH, () => new HttpResponse(null, { status: 401 })));
    await user.click(saveList());
    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC20 asks before the page is left with changes that are not saved', async () => {
    const { user } = await renderList();
    await user.click(visible(MEET));
    await user.click(screen.getByRole('link', { name: 'Another page' }));

    const question = screen.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
    await user.click(within(question).getByRole('button', { name: 'Ở lại' }));
    expect(visible(MEET)).not.toBeChecked();

    await user.click(screen.getByRole('link', { name: 'Another page' }));
    await user.click(button('Bỏ thay đổi'));
    expect(await screen.findByRole('heading', { name: 'The places' })).toBeInTheDocument();
  });
});

describe('the dialog of a question', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC20 opens with the question, the focus in its group, and gives the focus back when it closes', async () => {
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);

    expect(within(dialog).getByRole('combobox', { name: 'Nhóm' })).toHaveValue('booking');
    expect(within(dialog).getByRole('combobox', { name: 'Nhóm' })).toHaveFocus();
    expect(within(dialog).getByRole('switch', { name: 'Hiện trên web' })).toBeChecked();
    expect(within(dialog).getByRole('textbox', { name: 'Câu hỏi' })).toHaveValue(
      'How do I book a car?',
    );
    expect(within(dialog).getByRole('textbox', { name: 'Trả lời' })).toHaveAccessibleDescription(
      'Một hai đoạn ngắn. Dùng được link: [chữ](đường dẫn).',
    );
    expect(
      within(dialog)
        .getAllByRole('tab')
        .map((tab) => tab.ariaLabel),
    ).toEqual([
      'English, Đã có nội dung',
      'Tiếng Việt, Đã có nội dung',
      '한국어, Chưa có nội dung',
      '中文, Chưa có nội dung',
      '日本語, Chưa có nội dung',
      'Français, Đã có nội dung',
    ]);

    await press(page, dialog, 'Đóng');
    expect(dialog).not.toHaveAttribute('open');
    expect(button(`Sửa câu hỏi ${BOOK}`)).toHaveFocus();
  });

  it('AC20 adds a question, last in its group, on the web at once', async () => {
    const saves = captureItemSaves();
    const page = await renderList();
    const dialog = await openNew(page);
    expect(within(dialog).getByRole('switch', { name: 'Hiện trên web' })).toBeChecked();
    expect(within(dialog).queryByRole('button', { name: 'Xóa câu hỏi' })).not.toBeInTheDocument();

    answerList([
      ...FAQ_ITEMS.items,
      { ...faqItem(99, 'booking', { en: ['Can I bring a pet?', 'Yes.'] }), version: 1 },
    ]);
    await page.user.selectOptions(within(dialog).getByRole('combobox', { name: 'Nhóm' }), 'Đặt xe');
    fill(dialog, 'Câu hỏi', ' Can I bring a pet? ');
    fill(dialog, 'Trả lời', 'Yes.');
    await press(page, dialog, 'Lưu');

    await waitFor(() => expect(dialog).not.toHaveAttribute('open'));
    expect(saves).toEqual([
      {
        id: undefined,
        body: {
          group: 'booking',
          isVisible: true,
          translations: {
            en: { question: 'Can I bring a pet?', answer: 'Yes.' },
            vi: null,
            ko: null,
            zh: null,
            ja: null,
            fr: null,
          },
        },
      },
    ]);
    await waitFor(() =>
      expect(questions()).toEqual([
        BOOK,
        AHEAD,
        TODAY,
        'Can I bring a pet?',
        PER_PERSON,
        PAY,
        MEET,
      ]),
    );
    expect(button('Thêm câu hỏi')).toHaveFocus();
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
  });

  it('AC20 saves an edited question at once and leaves the changes that wait in the list', async () => {
    const saves = captureItemSaves();
    const listSaves = captureListSaves();
    const page = await renderList();
    await page.user.click(down(BOOK));
    await page.user.click(visible(MEET));

    const dialog = await openQuestion(page, AHEAD);
    await openTab(page, dialog, /^Tiếng Việt/);
    fill(dialog, 'Câu hỏi', 'Đặt trước mấy ngày?');
    await press(page, dialog, 'Lưu');

    await waitFor(() => expect(questions()[0]).toBe('Đặt trước mấy ngày?'));
    expect(saves[0]).toMatchObject({ id: SECOND, body: { version: 1 } });
    expect(visible(MEET)).not.toBeChecked();
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();

    // The save of the list sends the new version of that question, and the read versions of the others.
    await page.user.click(saveList());
    await waitFor(() => expect(listSaves).toHaveLength(1));
    expect(listSaves[0]?.items.map(({ version }) => version)).toEqual([2, 1, 1, 1, 1, 1]);
  });

  it('starts from the switch on screen, and saves it with the question', async () => {
    const saves = captureItemSaves();
    const page = await renderList();
    await page.user.click(visible(MEET));
    const dialog = await openQuestion(page, MEET);
    const shown = within(dialog).getByRole('switch', { name: 'Hiện trên web' });
    expect(shown).not.toBeChecked();
    expect(within(dialog).getByText('Đang ẩn')).toBeInTheDocument();

    answerList(
      FAQ_ITEMS.items.map((item) => (item.id === SIXTH ? { ...item, isVisible: false } : item)),
    );
    await press(page, dialog, 'Lưu');

    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]?.body.isVisible).toBe(false);
    await waitFor(() => expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument());
    expect(visible(MEET)).not.toBeChecked();
  });

  it('AC21 saves nothing without a group and an English text, and says so at each field', async () => {
    const saves = captureItemSaves();
    const page = await renderList();
    const dialog = await openNew(page);
    await openTab(page, dialog, /^Tiếng Việt/);
    fill(dialog, 'Câu hỏi', 'Mang thú cưng được không?');
    await press(page, dialog, 'Lưu');

    const group = within(dialog).getByRole('combobox', { name: 'Nhóm' });
    expect(group).toHaveFocus();
    expect(group).toHaveAccessibleDescription('Chọn một nhóm.');
    expect(within(dialog).getByRole('tab', { name: /^English, .*có lỗi$/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: /^Tiếng Việt, .*có lỗi$/ })).toBeInTheDocument();

    await page.user.selectOptions(group, 'Đón sân bay');
    expect(group).not.toHaveAttribute('aria-invalid');
    await press(page, dialog, 'Lưu');
    // The first wrong field is in English: its tab opens.
    const question = within(dialog).getByRole('textbox', { name: 'Câu hỏi' });
    expect(question).toHaveFocus();
    expect(question).toHaveAccessibleDescription('Điền câu hỏi tiếng Anh.');
    expect(within(dialog).getByRole('textbox', { name: 'Trả lời' })).toHaveAccessibleDescription(
      /Điền câu trả lời tiếng Anh\.$/,
    );

    fill(dialog, 'Câu hỏi', 'Can I bring a pet?');
    fill(dialog, 'Trả lời', 'Yes.');
    await press(page, dialog, 'Lưu');
    expect(within(dialog).getByRole('textbox', { name: 'Trả lời' })).toHaveAccessibleDescription(
      /Điền cả câu hỏi và câu trả lời, hoặc để trống cả hai\.$/,
    );
    expect(saves).toEqual([]);
  });

  it('AC21 refuses a link the web would not show, and a text over its limit', async () => {
    const saves = captureItemSaves();
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);
    fill(dialog, 'Câu hỏi', 'a'.repeat(201));
    fill(dialog, 'Trả lời', 'See [this](javascript:void).');
    await press(page, dialog, 'Lưu');

    expect(within(dialog).getByText('Câu hỏi tối đa 200 ký tự.')).toBeInTheDocument();
    expect(
      within(dialog).getByText('Link chỉ nhận /đường-dẫn, https:// hay mailto:.'),
    ).toBeInTheDocument();
    fill(dialog, 'Trả lời', 'a'.repeat(2001));
    expect(within(dialog).getByText('Câu trả lời tối đa 2.000 ký tự.')).toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  it('AC21 puts the errors the api found at their fields', async () => {
    server.use(
      http.put(ITEM_PATH, () =>
        problem(400, 'VALIDATION_FAILED', [
          { field: 'translations.fr.answer', message: 'link', rejectedValue: 'ftp://x' },
        ]),
      ),
    );
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);
    await press(page, dialog, 'Lưu');

    await waitFor(() =>
      expect(within(dialog).getByRole('tab', { name: /^Français/ })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
    expect(within(dialog).getByRole('textbox', { name: 'Trả lời' })).toHaveAccessibleDescription(
      /Link chỉ nhận/,
    );
  });

  it('says some data is not valid when the api refuses a field the dialog does not show', async () => {
    server.use(
      http.put(ITEM_PATH, () =>
        problem(400, 'VALIDATION_FAILED', [
          { field: 'version', message: 'null', rejectedValue: null },
        ]),
      ),
    );
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);
    await press(page, dialog, 'Lưu');

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Có dữ liệu chưa hợp lệ. Tải lại trang rồi thử lại.',
    );
  });

  it.each([
    [
      'the question was saved elsewhere',
      () => problem(409, 'OPTIMISTIC_LOCK_CONFLICT'),
      'Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.',
    ],
    [
      'the question was deleted elsewhere',
      () => problem(404, 'NOT_FOUND'),
      'Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.',
    ],
    [
      'the FAQ has its 60 questions',
      () => problem(409, 'FAQ_LIMIT_REACHED'),
      'Đã đủ 60 câu hỏi. Xóa một câu rồi thêm câu mới.',
    ],
    [
      'the account may not',
      () => new HttpResponse(null, { status: 403 }),
      'Tài khoản này không có quyền sửa câu hỏi.',
    ],
    [
      'the network fails',
      () => HttpResponse.error(),
      'Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa.',
    ],
  ])('AC20 keeps what was typed and says why when %s', async (_reason, answer, message) => {
    server.use(http.put(ITEM_PATH, answer));
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);
    fill(dialog, 'Câu hỏi', 'How do I book?');
    await press(page, dialog, 'Lưu');

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(message);
    expect(dialog).toHaveAttribute('open');
    expect(within(dialog).getByRole('textbox', { name: 'Câu hỏi' })).toHaveValue('How do I book?');
  });

  it('AC30 sends an ended session to sign in, with no message of a failed save', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    server.use(http.put(ITEM_PATH, () => new HttpResponse(null, { status: 401 })));
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);
    await press(page, dialog, 'Lưu');

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('saves once, and neither closes nor takes text, while the save runs', async () => {
    let saves = 0;
    server.use(
      http.put(ITEM_PATH, async () => {
        saves += 1;
        await delay('infinite');
      }),
    );
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);
    await press(page, dialog, 'Lưu');
    const saving = await within(dialog).findByRole('button', { name: 'Đang lưu…' });
    await page.user.click(saving);
    fill(dialog, 'Câu hỏi', 'Lost?');
    await press(page, dialog, 'Xóa câu hỏi');
    await press(page, dialog, 'Hủy');

    expect(saves).toBe(1);
    expect(dialog).toHaveAttribute('open');
    expect(within(dialog).getByRole('textbox', { name: 'Câu hỏi' })).toHaveValue(
      'How do I book a car?',
    );
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('AC20 asks before text that is not saved is lost, by Hủy, × or Esc', async () => {
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);
    fill(dialog, 'Trả lời', 'Call us.');

    await press(page, dialog, 'Hủy');
    const question = screen.getByRole('alertdialog', { name: 'Bỏ thay đổi?' });
    await page.user.click(within(question).getByRole('button', { name: 'Ở lại' }));
    expect(dialog).toHaveAttribute('open');
    expect(within(dialog).getByRole('textbox', { name: 'Trả lời' })).toHaveValue('Call us.');

    await page.user.keyboard('{Escape}');
    await page.user.click(button('Bỏ thay đổi'));
    expect(dialog).not.toHaveAttribute('open');
    expect(button(`Sửa câu hỏi ${BOOK}`)).toHaveFocus();

    // The next opening starts from the saved text.
    const again = await openQuestion(page, BOOK);
    expect(within(again).getByRole('textbox', { name: 'Trả lời' })).toHaveValue(
      'Send us [a message](/contact).',
    );
  });

  it('AC21 keeps the question when its delete is not confirmed', async () => {
    let deletes = 0;
    server.use(
      http.delete(ITEM_PATH, () => {
        deletes += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);
    await press(page, dialog, 'Xóa câu hỏi');

    const question = screen.getByRole('alertdialog', { name: 'Xóa câu hỏi này?' });
    expect(question).toHaveAccessibleDescription(
      'Câu hỏi và mọi bản dịch bị xóa khỏi web. Không hoàn tác được.',
    );
    const cancel = within(question).getByRole('button', { name: 'Hủy' });
    expect(cancel).toHaveFocus();
    await page.user.click(cancel);

    expect(dialog).toHaveAttribute('open');
    expect(questions()).toContain(BOOK);
    expect(deletes).toBe(0);
  });

  it('AC20 deletes a question, and leaves the changes that wait for the others', async () => {
    const page = await renderList();
    await page.user.click(down(PER_PERSON));
    const dialog = await openQuestion(page, BOOK);
    await press(page, dialog, 'Xóa câu hỏi');
    await page.user.click(button('Xóa'));

    await waitFor(() => expect(dialog).not.toHaveAttribute('open'));
    await waitFor(() => expect(questions()).toEqual([AHEAD, TODAY, PAY, PER_PERSON, MEET]));
    expect(screen.getByRole('heading', { name: 'Câu hỏi' })).toHaveFocus();
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
  });

  it('takes a question that was deleted elsewhere off the list', async () => {
    server.use(http.delete(ITEM_PATH, () => problem(404, 'NOT_FOUND')));
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);
    answerList(FAQ_ITEMS.items.slice(1));
    await press(page, dialog, 'Xóa câu hỏi');
    await page.user.click(button('Xóa'));

    await waitFor(() => expect(questions()).toEqual(ALL.slice(1)));
  });

  it('keeps the question and says why when its delete fails', async () => {
    server.use(http.delete(ITEM_PATH, () => HttpResponse.error()));
    const page = await renderList();
    const dialog = await openQuestion(page, BOOK);
    await press(page, dialog, 'Xóa câu hỏi');
    await page.user.click(button('Xóa'));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Chưa xóa được. Kiểm tra mạng rồi thử lại.',
    );
    expect(dialog).toHaveAttribute('open');
    expect(questions()).toEqual(ALL);
  });

  it('gives the focus to the list when the button of an empty one goes away', async () => {
    answerList([]);
    const page = await renderPage();
    await screen.findByText('Chưa có câu hỏi nào.');
    await page.user.click(screen.getAllByRole('button', { name: 'Thêm câu hỏi' })[1]!);
    const dialog = screen.getByRole('dialog', { name: 'Thêm câu hỏi' });
    answerList([faqItem(99, 'changes', { en: ['Is it free?', 'Yes.'] })]);
    await page.user.selectOptions(
      within(dialog).getByRole('combobox', { name: 'Nhóm' }),
      'Hủy và thay đổi',
    );
    fill(dialog, 'Câu hỏi', 'Is it free?');
    fill(dialog, 'Trả lời', 'Yes.');
    await press(page, dialog, 'Lưu');

    await waitFor(() => expect(questions()).toEqual(['Is it free?']));
    expect(screen.getByRole('heading', { name: 'Câu hỏi' })).toHaveFocus();
  });
});
