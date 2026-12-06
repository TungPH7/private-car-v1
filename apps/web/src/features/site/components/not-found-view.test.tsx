import { describe, expect, it } from 'vitest';

import { NotFoundView } from '~/features/site/components/not-found-view';
import { renderWithProviders, screen } from '~/testing/render';

// USR-ERR01 of PCAR-8: the 404 page in the language of the URL, with the copy of the SEO section of the SPEC and a link
// back to the home page of that language (AC5). An unsupported prefix such as /de is rendered as /en by the proxy, so
// its link goes to /en (AC15).
describe('<NotFoundView />', () => {
  it('AC5 shows the English copy of USR-ERR01 and links "Back to home" to /en', () => {
    renderWithProviders(<NotFoundView />);

    expect(screen.getByRole('main')).toHaveTextContent('Error 404');
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent(
      'The page you opened does not exist or has moved.',
    );
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/en');
  });

  it('AC5 shows the Vietnamese copy and links "Về trang chủ" to /vi', () => {
    renderWithProviders(<NotFoundView />, { locale: 'vi' });

    expect(screen.getByRole('main')).toHaveTextContent('Lỗi 404');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent(
      'Trang bạn mở không tồn tại hoặc đã được chuyển đi.',
    );
    expect(screen.getByRole('link', { name: 'Về trang chủ' })).toHaveAttribute('href', '/vi');
  });

  it('makes "Back to home" the primary button of the design system, md size', () => {
    renderWithProviders(<NotFoundView />, { locale: 'ja' });

    const link = screen.getByRole('link', { name: 'ホームに戻る' });
    expect(link).toHaveAttribute('href', '/ja');
    expect(link).toHaveClass('ld-btn', 'ld-btn--primary');
  });
});
