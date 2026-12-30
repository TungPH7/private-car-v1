import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@/config/paths';
import { type UpdateVehicleTypeInput } from '@/features/fleet/api/vehicle-types';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { SEAT_4, UPLOADED_IMAGE, savedVehicleType } from '@/testing/api-fixtures';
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

import { VehicleTypeEditRoute } from './vehicle-type-edit-route';

// The form of a vehicle type (ADM-FLT02; AC12, AC13 and AC20 of PCAR-154), in Vietnamese as its owner reads it. The car
// is SEAT_4 unless a test says otherwise: a photo, a model in English, Vietnamese and French, 2 large suitcases, 1 small
// bag, air-conditioning and Wi-Fi. The layout at each width, and the web once saved, are the E2E's.

/** A test that fills the form takes a few seconds when the whole suite runs at once. */
const FORM_TIMEOUT_MS = 15_000;
const PATH = '*/v1/admin/vehicle-types/:code';
const WEB_URL = 'http://localhost:3000';

async function renderPage(code = 'seat-4', language = 'vi') {
  await testI18n.changeLanguage(language);
  return renderWithRouter(
    createMemoryRouter(
      [
        { path: paths.fleet.path, element: <h1>The list</h1> },
        { path: paths.fleetCar.path, element: <VehicleTypeEditRoute /> },
        { path: paths.accessDenied.path, element: <p>No access page</p> },
      ],
      { initialEntries: [paths.fleet.getHref(), paths.fleetCar.getHref(code)] },
    ),
  );
}

async function renderForm(code?: string) {
  const result = await renderPage(code);
  await screen.findByRole('tablist', { name: 'Mẫu xe theo ngôn ngữ' });
  return result;
}

/** Answers PUT with the vehicle type it was sent, saved, and keeps each body. */
function captureSaves() {
  const bodies: UpdateVehicleTypeInput[] = [];
  server.use(
    http.put(PATH, async ({ request, params }) => {
      const body = (await request.json()) as UpdateVehicleTypeInput;
      bodies.push(body);
      return HttpResponse.json(savedVehicleType(String(params['code']), body));
    }),
  );
  return bodies;
}

function answerPut(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put(PATH, resolver));
}

/** A 400 of the api that names each wrong field. */
function refuse(errors: { field: string; rejectedValue: unknown }[]) {
  answerPut(() =>
    HttpResponse.json(
      {
        code: 'VALIDATION_FAILED',
        status: 400,
        errors: errors.map((error) => ({ ...error, message: 'wrong' })),
      },
      { status: 400 },
    ),
  );
}

const NAME = 'Tên hiện trên web';
const MODEL = 'Mẫu xe';
const LARGE = 'Vali lớn';
const SMALL = 'Túi nhỏ';

/** A field of the form; of a model, the one of the language in view. */
function field(name: string) {
  return screen.getByRole<HTMLInputElement>('textbox', { name });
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

function amenity(name: string) {
  return screen.getByRole('checkbox', { name });
}

function chooseImage(file: File) {
  fireEvent.change(screen.getByTestId('image-upload-input'), { target: { files: [file] } });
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

describe('the page of a vehicle type', () => {
  it('AC12 has the way back, the name and the code of the car, and a link to its block on the web', async () => {
    await renderForm();

    expect(screen.getByRole('heading', { level: 1, name: 'Xe 4 chỗ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Đội xe' })).toHaveAttribute('href', '/fleet');
    expect(screen.getByText('seat-4').parentElement).toHaveTextContent(
      'Mã seat-4. Số chỗ đi theo giá, không sửa ở đây.',
    );
    const web = await screen.findByRole('link', { name: 'Xem trên web: Xe 4 chỗ (mở tab mới)' });
    expect(web).toHaveAttribute('href', `${WEB_URL}/en/cars#seat-4`);
    expect(web).toHaveAttribute('target', '_blank');
  });

  it('has no link to the web where the admin has none', async () => {
    server.use(http.get('*/runtime-config.json', () => HttpResponse.json({ webUrl: '' })));
    await renderForm();

    expect(screen.queryByRole('link', { name: /Xem trên web/ })).not.toBeInTheDocument();
  });

  it('names the car in English for an admin in English', async () => {
    await renderPage('seat-7', 'en');

    expect(screen.getByRole('heading', { level: 1, name: '7-seat car' })).toBeInTheDocument();
  });

  it.each(['seat-9', 'new', 'toString'])('has no page for the code %s', async (code) => {
    await renderPage(code);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Không tìm thấy trang');
  });

  it('shows a skeleton until the car comes', async () => {
    server.use(http.get(PATH, () => delay('infinite')));
    await renderPage();

    expect(screen.getByLabelText('Đang tải loại xe')).toHaveAttribute('aria-busy', 'true');
  });

  it('says the car did not load, and loads it again', async () => {
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 500 })));
    const { user } = await renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được đội xe.');

    server.resetHandlers();
    await user.click(button('Thử lại'));

    expect(await screen.findByRole('tablist')).toBeInTheDocument();
  });

  it('AC20 sends an account without the right to the No access page', async () => {
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 403 })));
    await renderPage();

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('AC20 asks to sign in again when the session has ended', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 401 })));
    await renderPage();

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('the form of a vehicle type', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC12 has the photo, a tab per language with the name on the web read only, the capacity and the amenities', async () => {
    const result = await renderForm();

    const photo = within(card('Ảnh xe'));
    expect(photo.getByRole('img').getAttribute('src')).toContain(SEAT_4.image.key);
    expect(photo.getByRole('button', { name: 'Gỡ ảnh' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.getAttribute('aria-label'))).toEqual([
      'English, Đã có mẫu xe',
      'Tiếng Việt, Đã có mẫu xe',
      '한국어, Chưa có mẫu xe',
      '中文, Chưa có mẫu xe',
      '日本語, Chưa có mẫu xe',
      'Français, Đã có mẫu xe',
    ]);
    expect(field(NAME)).toHaveValue('4-seat car');
    expect(field(NAME)).toHaveAttribute('readonly');
    expect(field(NAME)).toHaveAccessibleDescription('Cố định trong MVP.');
    expect(field(MODEL)).toHaveValue('Toyota Vios or similar');
    expect(field(MODEL)).toHaveAccessibleDescription(
      'Ghi "or similar": khách biết xe có thể khác mẫu.',
    );
    await openTab(result, /^日本語/);
    expect(field(NAME)).toHaveValue('4人乗りの車');
    expect(field(MODEL)).toHaveValue('');

    expect(field('Khách tối đa')).toHaveValue('3');
    expect(field('Khách tối đa')).toHaveAttribute('readonly');
    expect(field(LARGE)).toHaveValue('2');
    expect(field(LARGE)).toHaveAttribute('inputmode', 'numeric');
    expect(field(SMALL)).toHaveValue('1');

    const amenities = within(screen.getByRole('group', { name: 'Tiện nghi' }));
    expect(
      amenities.getAllByRole<HTMLInputElement>('checkbox').map(({ checked }) => checked),
    ).toEqual([true, false, false, true, false]);
    expect(amenities.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Điều hòa',
      'Nước uống',
      'Sạc điện thoại',
      'Wi-Fi',
      'Ghế trẻ em khi đặt trước',
    ]);
  });

  it('opens empty for a car nobody has filled in', async () => {
    await renderForm('seat-7');

    expect(screen.getByText('Chưa có ảnh xe')).toBeInTheDocument();
    expect(field('Khách tối đa')).toHaveValue('6');
    expect(field(LARGE)).toHaveValue('');
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
  });

  it('AC12 saves the photo, the model, the bags and the amenities at once, says when, and takes what the api kept', async () => {
    const bodies = captureSaves();
    const result = await renderForm();
    const { user } = result;
    chooseImage(new File(['car'], 'car.png', { type: 'image/png' }));
    await openTab(result, /^Français/);
    fill(MODEL, '  Kia Morning ou similaire ');
    fill(LARGE, '4');
    await user.click(amenity('Wi-Fi'));
    await user.click(amenity('Nước uống'));
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
    await waitFor(() => expect(button('Lưu')).not.toHaveAttribute('aria-disabled'));

    await user.click(button('Lưu'));

    expect(await screen.findByText(/^Đã lưu lúc \d{2}:\d{2}$/)).toBeInTheDocument();
    expect(bodies).toEqual([
      {
        imageId: UPLOADED_IMAGE.id,
        models: { ...SEAT_4.models, fr: 'Kia Morning ou similaire' },
        largeSuitcases: 4,
        smallBags: 1,
        amenities: ['air-conditioning', 'bottled-water'],
        version: 3,
      },
    ]);
    expect(field(MODEL)).toHaveValue('Kia Morning ou similaire');
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();

    // The next save goes with the version of the first one.
    await user.click(button('Lưu'));
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]?.version).toBe(4);
  });

  it('AC12 "Hủy thay đổi" puts back what is saved', async () => {
    const { user } = await renderForm();
    expect(screen.queryByRole('button', { name: 'Hủy thay đổi' })).not.toBeInTheDocument();

    fill(MODEL, 'Changed');
    fill(SMALL, '9');
    await user.click(amenity('Wi-Fi'));
    await user.click(button('Gỡ ảnh'));
    await user.click(button('Hủy thay đổi'));

    expect(field(MODEL)).toHaveValue('Toyota Vios or similar');
    expect(field(SMALL)).toHaveValue('1');
    expect(amenity('Wi-Fi')).toBeChecked();
    expect(within(card('Ảnh xe')).getByRole('img')).toBeInTheDocument();
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
  });

  it('keeps what is typed while a save runs', async () => {
    let answer: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    answerPut(async ({ request }) => {
      const body = (await request.json()) as UpdateVehicleTypeInput;
      await held;
      return HttpResponse.json(savedVehicleType('seat-4', body));
    });
    const { user } = await renderForm();
    fill(MODEL, 'First');
    await user.click(button('Lưu'));
    expect(button('Đang lưu…')).toHaveAttribute('aria-disabled', 'true');
    fill(MODEL, 'Second');
    answer();

    expect(await screen.findByRole('button', { name: 'Lưu' })).toBeInTheDocument();
    expect(field(MODEL)).toHaveValue('Second');
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
  });

  it('AC13 saves nothing with a wrong field: the summary takes the focus, and each link opens its field', async () => {
    const bodies = captureSaves();
    const result = await renderForm();
    const { user } = result;
    fill(MODEL, ' ');
    fill(LARGE, '10');
    fill(SMALL, '1.5');
    await openTab(result, /^Français/);
    fill(MODEL, 'a'.repeat(121));

    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Tiếng Anh, Mẫu xe: Điền mẫu xe tiếng Anh.',
      'Tiếng Pháp, Mẫu xe: Mẫu xe tối đa 120 ký tự.',
      'Vali lớn: Điền số từ 0 đến 9.',
      'Túi nhỏ: Điền số từ 0 đến 9.',
    ]);
    expect(screen.getByText('Có 4 lỗi, chưa lưu.').closest('.alert-summary')).toHaveFocus();
    expect(bodies).toEqual([]);

    await user.click(screen.getByRole('link', { name: /^Tiếng Anh/ }));
    expect(field(MODEL)).toHaveFocus();
    expect(field(MODEL)).toHaveValue(' ');
    expect(field(MODEL)).toBeInvalid();
    expect(field(MODEL)).toHaveAccessibleDescription(/Điền mẫu xe tiếng Anh\./);
    expect(screen.getByRole('tab', { name: 'English, Chưa có mẫu xe, có lỗi' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(screen.getByRole('link', { name: /^Vali lớn/ }));
    expect(field(LARGE)).toHaveFocus();
    expect(field(LARGE)).toHaveAccessibleDescription('Điền số từ 0 đến 9.');

    // An error leaves once its field is right.
    fill(LARGE, '0');
    expect(field(LARGE)).toBeValid();
    expect(await summaryLines()).toHaveLength(3);
  });

  it('AC13 keeps the photo in use when a file is refused, says why, and saves nothing until it is settled', async () => {
    const bodies = captureSaves();
    const { user } = await renderForm();
    chooseImage(new File(['car'], 'car.gif', { type: 'image/gif' }));
    const photo = within(card('Ảnh xe'));
    expect(await photo.findByRole('alert')).toHaveTextContent('Chỉ nhận JPEG và PNG.');
    expect(photo.getByRole('img').getAttribute('src')).toContain(SEAT_4.image.key);

    await user.click(button('Lưu'));

    const [line] = await summaryLines();
    expect(line).toMatch(/^Ảnh xe: .*Chỉ nhận JPEG và PNG\./);
    expect(bodies).toEqual([]);
    await user.click(screen.getByRole('link', { name: /^Ảnh xe: / }));
    expect(button('Đổi ảnh')).toHaveFocus();
    await user.click(button('Hủy thay đổi'));
    expect(screen.queryByText(/chưa lưu\.$/)).not.toBeInTheDocument();
    await user.click(button('Lưu'));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.imageId).toBe(SEAT_4.image.id);
  });

  it('AC13 puts the errors the api found at their fields', async () => {
    refuse([
      { field: 'models.vi', rejectedValue: 'x'.repeat(121) },
      { field: 'smallBags', rejectedValue: 10 },
      { field: 'version', rejectedValue: null },
    ]);
    const { user } = await renderForm();
    fill(MODEL, 'Changed');
    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Tiếng Việt, Mẫu xe: Mẫu xe tối đa 120 ký tự.',
      'Túi nhỏ: Điền số từ 0 đến 9.',
      'Có dữ liệu chưa hợp lệ. Tải lại trang rồi thử lại.',
    ]);
    expect(screen.queryByText(/Chưa lưu được/)).not.toBeInTheDocument();
  });

  it('AC13 asks for another photo when the api no longer has the one chosen', async () => {
    refuse([{ field: 'imageId', rejectedValue: SEAT_4.image.id }]);
    const { user } = await renderForm();
    await user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Ảnh xe: Ảnh đã chọn không còn dùng được. Hãy chọn lại ảnh.',
    ]);
  });

  it.each([
    ['the server fails', 500, undefined, 'Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa.'],
    ['AC20 the right is gone', 403, undefined, 'Tài khoản này không có quyền sửa đội xe.'],
    [
      'the car was saved elsewhere',
      409,
      'OPTIMISTIC_LOCK_CONFLICT',
      'Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.',
    ],
  ])('says why when %s, and keeps the text', async (_why, status, code, message) => {
    answerPut(() => HttpResponse.json({ code, status }, { status }));
    const { user } = await renderForm();
    fill(MODEL, 'Changed');
    await user.click(button('Lưu'));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(field(MODEL)).toHaveValue('Changed');
    await user.click(button('Hủy thay đổi'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC20 asks to sign in again when the session ended before the save, and says nothing else', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerPut(() => new HttpResponse(null, { status: 401 }));
    const { user } = await renderForm();
    fill(MODEL, 'Changed');
    await user.click(button('Lưu'));

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC12 asks before it leaves with unsaved changes', async () => {
    const { user } = await renderForm();
    fill(MODEL, 'Changed');

    await user.click(screen.getByRole('link', { name: 'Đội xe' }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' }),
    ).toBeInTheDocument();
    await user.click(button('Ở lại'));
    expect(field(MODEL)).toHaveValue('Changed');
    await user.click(screen.getByRole('link', { name: 'Đội xe' }));
    await user.click(button('Bỏ thay đổi'));

    expect(await screen.findByRole('heading', { name: 'The list' })).toBeInTheDocument();
  });
});
