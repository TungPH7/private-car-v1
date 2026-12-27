import { type QueryClient } from '@tanstack/react-query';
import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@/config/paths';
import { type UpdateBrandInput } from '@/features/brand/api/brand';
import { siteSettingsKeys } from '@/features/site-settings/api/get-site-settings';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { BRAND, savedBrand, SITE_SETTINGS } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { fireEvent, renderWithRouter, screen, waitFor, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { BrandRoute } from './brand-route';

// The Brand page (ADM-SET04; AC26 and AC30 of PCAR-152), in Vietnamese as its owner reads it. The brand is BRAND unless
// a test says otherwise. The layout at each width, and the web once saved, are the E2E's.

const PATH = '*/v1/admin/brand';
const NAME = 'Tên thương hiệu';
const EMAIL = 'Email liên hệ';

async function renderPage(queryClient?: QueryClient) {
  await testI18n.changeLanguage('vi');
  return renderWithRouter(
    createMemoryRouter(
      [
        { path: paths.brand.path, element: <BrandRoute /> },
        { path: paths.accessDenied.path, element: <p>No access page</p> },
      ],
      { initialEntries: [paths.brand.getHref()] },
    ),
    queryClient ? { queryClient } : {},
  );
}

async function renderForm(queryClient?: QueryClient) {
  const result = await renderPage(queryClient);
  await screen.findByRole('textbox', { name: NAME });
  return result;
}

/** Answers PUT with the brand it was sent, saved, and keeps each body. */
function captureSaves() {
  const bodies: UpdateBrandInput[] = [];
  server.use(
    http.put(PATH, async ({ request }) => {
      const body = (await request.json()) as UpdateBrandInput;
      bodies.push(body);
      return HttpResponse.json(savedBrand(body));
    }),
  );
  return bodies;
}

function field(name: string) {
  return screen.getByRole<HTMLInputElement>('textbox', { name });
}

function fill(name: string, value: string) {
  fireEvent.change(field(name), { target: { value } });
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

function preview() {
  return screen.getByRole('region', { name: 'Xem trước' });
}

afterEach(() => {
  resetApiAuth();
});

describe('the Brand page', () => {
  it('AC26 has its title, the brand in use, and what a new name changes', async () => {
    await renderForm();

    expect(screen.getByRole('heading', { level: 1, name: 'Thương hiệu' })).toBeInTheDocument();
    expect(field(NAME)).toHaveValue('Lantern Drivers');
    expect(field(NAME)).toHaveAccessibleDescription(
      '15 / 60 Chữ cuối cùng của tên hiện màu xanh ở logo chữ.',
    );
    expect(field(EMAIL)).toHaveValue('hello@lanterndrivers.test');
    expect(field(EMAIL)).toHaveAccessibleDescription('Hiện ở trang Liên hệ.');
    expect(
      screen.getByText(/^Đổi tên: web đổi chữ ở mọi trang sau vài giây\./),
    ).toBeInTheDocument();
  });

  it('shows a skeleton until the brand comes', async () => {
    server.use(http.get(PATH, () => delay('infinite')));
    await renderPage();

    expect(screen.getByLabelText('Đang tải thương hiệu')).toHaveAttribute('aria-busy', 'true');
  });

  it('says the brand did not load, and loads it again', async () => {
    server.use(http.get(PATH, () => new HttpResponse(null, { status: 500 })));
    const { user } = await renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa tải được thương hiệu. Kiểm tra mạng rồi thử lại.',
    );

    server.resetHandlers();
    await user.click(button('Thử lại'));

    expect(await screen.findByRole('textbox', { name: NAME })).toBeInTheDocument();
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

describe('the preview of the brand', () => {
  it('AC26 follows the name being typed, in the header of the web and the result on Google', async () => {
    await renderForm();
    fill(NAME, 'Hoi An Night');

    const drawing = within(preview()).getByTestId('brand-preview');
    expect(drawing).toHaveAttribute('aria-hidden', 'true');
    expect(within(drawing).getByText('Night', { exact: true }).parentElement).toHaveTextContent(
      /^Hoi An Night$/,
    );
    expect(drawing).toHaveTextContent('Chat with us');
    expect(drawing).toHaveTextContent('Hue Airport → Hoi An: private car · Hoi An Night');
    await waitFor(() =>
      expect(drawing).toHaveTextContent('Hoi An Night · localhost:3000 › routes'),
    );
    expect(preview()).toHaveTextContent('Xem trước với tên: Hoi An Night');
  });

  it('leaves the address out where the admin knows no web', async () => {
    server.use(http.get('*/runtime-config.json', () => HttpResponse.json({ webUrl: '' })));
    await renderForm();

    expect(preview()).toHaveTextContent('Lantern Drivers › routes');
  });

  it('keeps the name in use while the field is empty, as the web does', async () => {
    await renderForm();
    fill(NAME, '  ');

    expect(preview()).toHaveTextContent('Xem trước với tên: Lantern Drivers');
  });

  it('has nothing to press', async () => {
    await renderForm();

    expect(within(preview()).queryByRole('button', { hidden: true })).not.toBeInTheDocument();
    expect(within(preview()).queryByRole('link', { hidden: true })).not.toBeInTheDocument();
  });
});

describe('the form of the brand', () => {
  it('AC26 saves the name and the email with the version, says when, and the sidebar takes the name', async () => {
    const bodies = captureSaves();
    const { user, queryClient } = await renderForm();
    queryClient.setQueryData(siteSettingsKeys.all, SITE_SETTINGS);
    fill(NAME, ' Night Lantern ');
    fill(EMAIL, 'hello@nightlantern.test');
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();

    await user.click(button('Lưu'));

    expect(await screen.findByText(/^Đã lưu lúc \d{2}:\d{2}$/)).toBeInTheDocument();
    expect(bodies).toEqual([
      { brandName: 'Night Lantern', email: 'hello@nightlantern.test', version: 4 },
    ]);
    expect(field(NAME)).toHaveValue('Night Lantern');
    expect(queryClient.getQueryData(siteSettingsKeys.all)).toEqual({
      ...SITE_SETTINGS,
      brandName: 'Night Lantern',
    });

    // The next save goes with the version of the first one.
    await user.click(button('Lưu'));
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]?.version).toBe(5);
  });

  it('AC26 takes the email away with an empty field', async () => {
    const bodies = captureSaves();
    const { user } = await renderForm();
    fill(EMAIL, '');

    await user.click(button('Lưu'));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ brandName: 'Lantern Drivers', email: null, version: 4 });
  });

  it('AC26 saves nothing with wrong fields: the summary takes the focus, and each link opens its field', async () => {
    const bodies = captureSaves();
    const { user } = await renderForm();
    fill(NAME, '');
    fill(EMAIL, 'hello@');

    await user.click(button('Lưu'));

    const summary = screen.getByRole('alert');
    expect(summary).toHaveFocus();
    expect(summary).toHaveTextContent('Có 2 lỗi, chưa lưu.');
    expect(
      within(summary)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Tên thương hiệu: Điền tên thương hiệu.',
      'Email liên hệ: Email chưa đúng định dạng.',
    ]);
    await user.click(within(summary).getByRole('link', { name: /^Email/ }));
    expect(field(EMAIL)).toHaveFocus();
    expect(field(EMAIL)).toBeInvalid();
    expect(field(EMAIL)).toHaveAccessibleDescription(/Email chưa đúng định dạng\.$/);
    expect(bodies).toEqual([]);

    // An error leaves once its field is right.
    fill(EMAIL, '');
    expect(field(EMAIL)).toBeValid();
    expect(screen.getByRole('alert')).toHaveTextContent('Có 1 lỗi, chưa lưu.');
  });

  it('AC26 says in the counter that the name is over 60 characters', async () => {
    const { user } = await renderForm();
    fill(NAME, 'a'.repeat(61));

    expect(screen.getByText('61 / 60 · Quá dài')).toBeInTheDocument();
    expect(screen.getByText('Tên thương hiệu dài quá 60 ký tự.')).toBeInTheDocument();
    await user.click(button('Lưu'));

    expect(field(NAME)).toHaveAccessibleDescription(/Tên tối đa 60 ký tự\.$/);
  });

  it('AC26 puts the errors of the api at their fields, one the form does not show in the summary alone', async () => {
    server.use(
      http.put(PATH, () =>
        HttpResponse.json(
          {
            status: 400,
            code: 'VALIDATION_FAILED',
            errors: [
              { field: 'email', rejectedValue: 'a@b', message: 'must be one email address' },
              { field: 'version', rejectedValue: null, message: 'must not be null' },
            ],
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = await renderForm();
    await user.click(button('Lưu'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Có 2 lỗi, chưa lưu.');
    expect(field(EMAIL)).toBeInvalid();
    expect(field(NAME)).toBeValid();
    expect(screen.getByRole('alert')).toHaveTextContent('Có dữ liệu chưa hợp lệ.');
  });

  it.each([
    [
      409,
      'OPTIMISTIC_LOCK_CONFLICT',
      'Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.',
    ],
    [403, 'ACCESS_DENIED', 'Tài khoản này không có quyền sửa thương hiệu.'],
    [500, 'INTERNAL', 'Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa.'],
  ])(
    'AC30 says why a save failed with %i, and keeps what was typed',
    async (status, code, text) => {
      server.use(http.put(PATH, () => HttpResponse.json({ status, code }, { status })));
      const { user } = await renderForm();
      fill(NAME, 'Night Lantern');

      await user.click(button('Lưu'));

      expect(await screen.findByRole('alert')).toHaveTextContent(text);
      expect(field(NAME)).toHaveValue('Night Lantern');
      expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
    },
  );

  it('AC30 asks to sign in again when the session ended before the save', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    server.use(http.put(PATH, () => new HttpResponse(null, { status: 401 })));
    const { user } = await renderForm();

    await user.click(button('Lưu'));

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps what is typed while a save runs, and sends the save once', async () => {
    let answer: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let saves = 0;
    server.use(
      http.put(PATH, async ({ request }) => {
        saves += 1;
        const body = (await request.json()) as UpdateBrandInput;
        await held;
        return HttpResponse.json(savedBrand(body));
      }),
    );
    const { user } = await renderForm();
    fill(NAME, 'First');
    await user.click(button('Lưu'));
    fireEvent.submit(field(NAME).form!);
    fill(NAME, 'Second');
    answer();

    expect(await screen.findByRole('button', { name: 'Lưu' })).toBeInTheDocument();
    expect(field(NAME)).toHaveValue('Second');
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
    expect(saves).toBe(1);
  });

  it('puts the saved brand back with "Hủy thay đổi", its errors gone', async () => {
    const { user } = await renderForm();
    fill(NAME, '');
    await user.click(button('Lưu'));

    await user.click(button('Hủy thay đổi'));

    expect(field(NAME)).toHaveValue(BRAND.brandName);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
  });
});
