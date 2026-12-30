import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@/config/paths';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { DEMO_AN, DEMO_DUNG } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { renderWithRouter, screen, waitFor, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { DriverListRoute } from './driver-list-route';

// The Fleet page on its tab of the drivers (ADM-FLT03; AC14 of PCAR-154), in Vietnamese as its owner reads it unless a
// test says otherwise. DEMO_AN has everything; DEMO_CHI no introduction in Korean; DEMO_DUNG a name alone. The layout at
// each width is the E2E's: jsdom does not paint.

const PATH = '*/v1/admin/drivers';

async function renderPage(language = 'vi') {
  await testI18n.changeLanguage(language);
  return renderWithRouter(
    createMemoryRouter(
      [
        { path: paths.fleetDrivers.path, element: <DriverListRoute /> },
        { path: paths.accessDenied.path, element: <p>No access page</p> },
      ],
      { initialEntries: [paths.fleetDrivers.getHref()] },
    ),
  );
}

function answer(resolver: Parameters<typeof http.get>[1]) {
  server.use(http.get(PATH, resolver));
}

/** The row of a driver, by the first name. */
async function row(name: string) {
  const table = await screen.findByRole('table');
  return within(table).getByRole('row', { name: new RegExp(`^${name}`) });
}

afterEach(() => {
  resetApiAuth();
});

describe('the Fleet page, on its tab of the drivers', () => {
  it('AC14 has its title, "Thêm tài xế", and the two tabs with their counts', async () => {
    await renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Đội xe' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Thêm tài xế' })).toHaveAttribute(
      'href',
      '/fleet/drivers/new',
    );
    const tabs = within(screen.getByRole('navigation', { name: 'Đội xe' }));
    const cars = await tabs.findByRole('link', { name: 'Loại xe, 2 loại xe' });
    expect(cars).toHaveAttribute('href', '/fleet');
    expect(cars).not.toHaveAttribute('aria-current');
    expect(await tabs.findByRole('link', { name: 'Tài xế, 3 tài xế' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('heading', { level: 2, name: '3 tài xế' })).toBeInTheDocument();
  });

  it('AC14 lists the drivers in the order of the web, the hidden ones too', async () => {
    await renderPage();
    await row('Demo An');

    expect(
      screen
        .getAllByRole('rowheader')
        .map((cell) => cell.querySelector('.rows__title')?.textContent),
    ).toEqual(['Demo An', 'Demo Chi', 'Demo Dung']);
  });

  it('AC14 shows the photo, the name, the spoken languages, the first year and the texts of a driver', async () => {
    await renderPage();
    const driver = await row('Demo An');

    await waitFor(() => expect(driver.querySelector('img')).toHaveAttribute('src'));
    expect(driver.querySelector('img')).toHaveAttribute('alt', '');
    const speaks = within(driver).getByRole('img', { name: 'Nói được: English, Tiếng Việt' });
    expect(speaks).toHaveTextContent('ENVI');
    expect(within(driver).getByText('2012')).toBeInTheDocument();
    // What stands in place of the year on a phone, whose columns have no head.
    expect(within(driver).getByText('Lái từ 2012')).toBeInTheDocument();
    expect(within(driver).queryByText(/Còn thiếu/)).not.toBeInTheDocument();
    expect(within(driver).getByRole('link', { name: 'Sửa Demo An' })).toHaveAttribute(
      'href',
      `/fleet/drivers/${DEMO_AN.id}`,
    );
  });

  it('AC14 marks a language as done only with both its highlight and its introduction', async () => {
    await renderPage();
    const driver = await row('Demo Chi');

    expect(
      within(driver).getByRole('img', { name: /^Có đủ câu nổi bật và lời giới thiệu/ }),
    ).toHaveAccessibleName(
      'Có đủ câu nổi bật và lời giới thiệu: English, Tiếng Việt, 中文, 日本語, Français; chưa đủ: 한국어',
    );
  });

  it('AC14 says what a driver still needs to be shown, and leaves no cell blank', async () => {
    await renderPage();
    const driver = await row('Demo Dung');

    expect(
      within(driver).getByText(
        'Còn thiếu: đồng ý, ảnh, năm bắt đầu lái, nơi sống, ngôn ngữ nói được, câu nổi bật tiếng Anh, lời giới thiệu tiếng Anh',
      ),
    ).toBeInTheDocument();
    expect(driver.querySelector('img')).toBeNull();
    expect(within(driver).getAllByText('—')).toHaveLength(2);
    expect(within(driver).getByText('Chưa có ngôn ngữ nói được')).toBeInTheDocument();
    expect(within(driver).getByText('Chưa có năm bắt đầu lái')).toBeInTheDocument();
  });

  it('AC14 names only what is missing', async () => {
    answer(() =>
      HttpResponse.json({
        drivers: [{ ...DEMO_AN, isVisible: false, missingToShow: ['consent', 'introduction'] }],
      }),
    );
    await renderPage();

    expect(
      within(await row('Demo An')).getByText('Còn thiếu: đồng ý, lời giới thiệu tiếng Anh'),
    ).toBeInTheDocument();
  });

  it('keeps the icon of a person when a photo does not load', async () => {
    server.use(
      http.get('*/v1/admin/driver-photos/:file', () => new HttpResponse(null, { status: 404 })),
    );
    await renderPage();
    const driver = await row('Demo An');

    expect(driver.querySelector('.thumb--round svg')).not.toBeNull();
    expect(driver.querySelector('img')).toBeNull();
  });

  it('AC22 has no button that deletes a driver', async () => {
    await renderPage();
    await row('Demo Dung');

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('speaks English', async () => {
    await renderPage('en');

    const driver = await row('Demo Dung');
    expect(
      within(driver).getByText(
        'Still missing: consent, photo, first year of driving, home place, spoken languages, English highlight, English introduction',
      ),
    ).toBeInTheDocument();
    expect(within(driver).getByRole('link', { name: 'Edit Demo Dung' })).toHaveAttribute(
      'href',
      `/fleet/drivers/${DEMO_DUNG.id}`,
    );
  });

  it('says there is no driver yet, and offers to add one', async () => {
    answer(() => HttpResponse.json({ drivers: [] }));
    await renderPage();

    expect(await screen.findByText('Chưa có tài xế nào.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const add = screen.getAllByRole('link', { name: 'Thêm tài xế' });
    expect(add.map((link) => link.getAttribute('href'))).toEqual([
      '/fleet/drivers/new',
      '/fleet/drivers/new',
    ]);
  });

  it('shows a skeleton of three rows until the drivers come', async () => {
    answer(() => delay('infinite'));
    await renderPage();

    const loading = screen.getByLabelText('Đang tải danh sách tài xế');
    expect(loading).toHaveAttribute('aria-busy', 'true');
    expect(loading.children).toHaveLength(3);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says the drivers did not load, and loads them again', async () => {
    answer(() => new HttpResponse(null, { status: 500 }));
    const { user } = await renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa tải được đội xe. Kiểm tra mạng rồi thử lại.',
    );

    server.resetHandlers();
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await row('Demo An')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC20 sends an account without the right to the No access page', async () => {
    answer(() => new HttpResponse(null, { status: 403 }));
    await renderPage();

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('AC20 asks to sign in again when the session has ended', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answer(() => new HttpResponse(null, { status: 401 }));
    await renderPage();

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
