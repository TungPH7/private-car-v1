import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@/config/paths';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { server } from '@/testing/msw/server';
import { renderWithRouter, screen, waitFor, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { InfoPageListRoute } from './info-page-list-route';

// The Information pages page (ADM-INFO01; AC18 of PCAR-152), in Vietnamese as its owner reads it unless a test says
// otherwise. The layout at each width is the E2E's: jsdom does not paint.

const PATH = '*/v1/admin/info-pages';

async function renderPage(language = 'vi') {
  await testI18n.changeLanguage(language);
  return renderWithRouter(
    createMemoryRouter(
      [
        { path: paths.infoPages.path, element: <InfoPageListRoute /> },
        { path: paths.accessDenied.path, element: <p>No access page</p> },
      ],
      { initialEntries: [paths.infoPages.getHref()] },
    ),
  );
}

function answer(resolver: Parameters<typeof http.get>[1]) {
  server.use(http.get(PATH, resolver));
}

/** The cells of each page, in order. */
async function rows(): Promise<HTMLElement[][]> {
  const table = await screen.findByRole('table', { name: '5 trang' });
  const [, ...body] = within(table).getAllByRole('row');
  return body.map((row) => Array.from(row.children) as HTMLElement[]);
}

afterEach(() => {
  resetApiAuth();
});

describe('the Information pages page', () => {
  it('AC18 lists the five pages with their name in both languages and their path on the web', async () => {
    await renderPage();

    expect((await rows()).map(([name, path]) => [name?.textContent, path?.textContent])).toEqual([
      ['Giới thiệuAbout us', '/about'],
      ['Cách đặt xeHow booking works', '/how-booking-works'],
      ['Chính sách hủyCancellation policy', '/cancellation-policy'],
      ['Chính sách quyền riêng tưPrivacy policy', '/privacy-policy'],
      ['Điều khoảnTerms', '/terms'],
    ]);
    expect(screen.getByRole('heading', { level: 1, name: 'Trang thông tin' })).toBeInTheDocument();
  });

  it('AC18 says in words which languages have a text and which have none', async () => {
    await renderPage();
    const all = await rows();

    expect(within(all[0]![2]!).getByRole('img')).toHaveAccessibleName(
      'Đã có nội dung: English, Tiếng Việt, 한국어, 中文, 日本語, Français',
    );
    const marks = within(all[2]![2]!).getByRole('img');
    expect(marks).toHaveAccessibleName(
      'Đã có nội dung: English, Tiếng Việt, 한국어, Français; chưa có: 中文, 日本語',
    );
    expect(marks).toHaveTextContent('ENVIKOZHJAFR');
  });

  it('AC18 gives the last edit of each page, and a link to edit it', async () => {
    await renderPage();
    const all = await rows();

    const edited = new Date('2026-12-26T02:15:00Z');
    const time = `${String(edited.getHours()).padStart(2, '0')}:${String(edited.getMinutes()).padStart(2, '0')}`;
    expect(all[2]![3]!.querySelector('time')).toHaveAttribute('datetime', '2026-12-26T02:15:00Z');
    expect(all[2]![3]).toHaveTextContent(`/12/2026 ${time}`);
    expect(screen.getByRole('link', { name: 'Sửa trang Chính sách hủy' })).toHaveAttribute(
      'href',
      '/pages/cancellation-policy',
    );
  });

  it('AC18 has the tabs Pages and FAQ, with the number of questions once it is known', async () => {
    await renderPage();
    const tabs = screen.getByRole('navigation', { name: 'Nội dung của web' });

    expect(within(tabs).getByRole('link', { name: 'Trang' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const faq = await within(tabs).findByRole('link', { name: 'Câu hỏi thường gặp, 9 câu hỏi' });
    expect(faq).toHaveAttribute('href', '/pages/faq');
    expect(faq).not.toHaveAttribute('aria-current');
  });

  it('says where the Contact page takes its content from', async () => {
    await renderPage();

    const link = await screen.findByRole('link', { name: 'Cài đặt → Kênh liên hệ' });
    expect(link).toHaveAttribute('href', '/settings/contact-channels');
    expect(link.parentElement).toHaveTextContent(
      'Trang Liên hệ lấy kênh, địa chỉ và giờ từ Cài đặt → Kênh liên hệ.',
    );
  });

  it('speaks English, with the Vietnamese name of each page under it', async () => {
    await renderPage('en');

    const table = await screen.findByRole('table', { name: '5 pages' });
    const name = within(table).getByRole('rowheader', { name: /^Cancellation policy/ });
    expect(within(name).getByText('Chính sách hủy')).toHaveAttribute('lang', 'vi');
    expect(within(table).getByRole('link', { name: 'Edit the page Terms' })).toBeInTheDocument();
  });

  it('says it is loading until the pages come', async () => {
    answer(() => delay('infinite'));
    await renderPage();

    expect(screen.getByLabelText('Đang tải danh sách trang')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says the pages did not load, and loads them again', async () => {
    answer(() => new HttpResponse(null, { status: 500 }));
    const { user } = await renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa tải được danh sách trang. Kiểm tra mạng rồi thử lại.',
    );

    server.resetHandlers();
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await rows()).toHaveLength(5);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC30 sends an account without the right to the No access page', async () => {
    answer(() => new HttpResponse(null, { status: 403 }));
    await renderPage();

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('AC30 asks to sign in again when the session has ended', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answer(() => new HttpResponse(null, { status: 401 }));
    await renderPage();

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
