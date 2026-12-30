import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@/config/paths';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { SEAT_4 } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { renderWithRouter, screen, waitFor, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { VehicleTypeListRoute } from './vehicle-type-list-route';

// The Fleet page on its tab of the cars (ADM-FLT01; AC12 of PCAR-154), in Vietnamese as its owner reads it unless a test
// says otherwise. SEAT_4 has a photo, models in English, Vietnamese and French, and its bags; SEAT_7 has nothing yet.
// The layout at each width is the E2E's: jsdom does not paint.

const PATH = '*/v1/admin/vehicle-types';

async function renderPage(language = 'vi') {
  await testI18n.changeLanguage(language);
  return renderWithRouter(
    createMemoryRouter(
      [
        { path: paths.fleet.path, element: <VehicleTypeListRoute /> },
        { path: paths.accessDenied.path, element: <p>No access page</p> },
      ],
      { initialEntries: [paths.fleet.getHref()] },
    ),
  );
}

function answer(resolver: Parameters<typeof http.get>[1]) {
  server.use(http.get(PATH, resolver));
}

/** The row of a car, by its name. */
async function row(name: string) {
  const table = await screen.findByRole('table');
  return within(table).getByRole('row', { name: new RegExp(`^${name}`) });
}

afterEach(() => {
  resetApiAuth();
});

describe('the Fleet page, on its tab of the cars', () => {
  it('AC12 has its title, the tab "Loại xe" with the number of cars and the tab "Tài xế"', async () => {
    await renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Đội xe' })).toBeInTheDocument();
    const tabs = screen.getByRole('navigation', { name: 'Đội xe' });
    const tab = await within(tabs).findByRole('link', { name: 'Loại xe, 2 loại xe' });
    expect(tab).toHaveAttribute('href', '/fleet');
    expect(tab).toHaveAttribute('aria-current', 'page');
    expect(await within(tabs).findByRole('link', { name: 'Tài xế, 3 tài xế' })).toHaveAttribute(
      'href',
      '/fleet/drivers',
    );
    expect(screen.getByRole('heading', { level: 2, name: '2 loại xe' })).toBeInTheDocument();
  });

  it('AC12 lists a car with its photo, name, code, English model, passengers, bags and languages', async () => {
    await renderPage();
    const car = await row('Xe 4 chỗ');

    expect(within(car).getByRole('rowheader')).toHaveTextContent('Xe 4 chỗseat-4');
    expect(car.querySelector('img')?.getAttribute('src')).toContain(SEAT_4.image.key);
    expect(within(car).getByText('Toyota Vios or similar')).toHaveAttribute('lang', 'en');
    expect(within(car).getByText('3')).toBeInTheDocument();
    expect(within(car).getByText('2 / 1')).toBeInTheDocument();
    // What stands in place of both columns on a phone.
    expect(within(car).getByText('3 khách, 2 vali lớn, 1 túi nhỏ')).toBeInTheDocument();
    const marks = within(car).getByRole('img', { name: /^Đã có mẫu xe/ });
    expect(marks).toHaveAccessibleName(
      'Đã có mẫu xe: English, Tiếng Việt, Français; chưa có: 한국어, 中文, 日本語',
    );
    expect(marks).toHaveTextContent('ENVIKOZHJAFR');
    expect(within(car).getByRole('link', { name: 'Sửa xe 4 chỗ' })).toHaveAttribute(
      'href',
      '/fleet/cars/seat-4',
    );
  });

  it('says what a car nobody has filled in does not have', async () => {
    await renderPage();
    const car = await row('Xe 7 chỗ');

    expect(car.querySelector('img')).toBeNull();
    expect(within(car).getByText('Chưa có mẫu xe')).toBeInTheDocument();
    expect(within(car).getByText('—')).toBeInTheDocument();
    expect(within(car).getByText('Chưa có số vali')).toBeInTheDocument();
    expect(within(car).getByText('6 khách, vali: —')).toBeInTheDocument();
    expect(within(car).getByRole('img')).toHaveAccessibleName(
      'chưa có: English, Tiếng Việt, 한국어, 中文, 日本語, Français',
    );
  });

  it('speaks English', async () => {
    await renderPage('en');

    expect(screen.getByRole('heading', { level: 1, name: 'Fleet' })).toBeInTheDocument();
    const car = await row('4-seat car');
    expect(
      within(car).getByText('3 passengers, 2 large suitcases, 1 small bag'),
    ).toBeInTheDocument();
    expect(within(car).getByRole('link', { name: 'Edit the 4-seat car' })).toBeInTheDocument();
  });

  it('shows a skeleton until the cars come', async () => {
    answer(() => delay('infinite'));
    await renderPage();

    expect(screen.getByLabelText('Đang tải đội xe')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says the cars did not load, and loads them again', async () => {
    answer(() => new HttpResponse(null, { status: 500 }));
    const { user } = await renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa tải được đội xe. Kiểm tra mạng rồi thử lại.',
    );

    server.resetHandlers();
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await row('Xe 4 chỗ')).toBeInTheDocument();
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
