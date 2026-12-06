import { describe, expect, it, vi } from 'vitest';

import { ErrorFallback } from '@/components/feedback/error-fallback';
import { renderWithProviders, screen } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

// The page of a render that failed (the ErrorBoundary of the admin): the layout of ADM-ERR01 with its own title,
// description and a "Try again" button that renders again.
describe('ErrorFallback', () => {
  it('says something went wrong, as the one H1, and asks to try again in a few seconds', () => {
    renderWithProviders(<ErrorFallback onRetry={vi.fn()} />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Something went wrong' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Try again in a few seconds.')).toBeInTheDocument();
  });

  it('renders again when "Try again" is pressed', async () => {
    const onRetry = vi.fn();
    const { user } = renderWithProviders(<ErrorFallback onRetry={onRetry} />);

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('speaks Vietnamese', async () => {
    await testI18n.changeLanguage('vi');

    renderWithProviders(<ErrorFallback onRetry={vi.fn()} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Đã có lỗi' })).toBeInTheDocument();
    expect(screen.getByText('Thử lại sau ít giây.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });

  it('stands in a page of its own when the frame of the admin is gone too', () => {
    renderWithProviders(<ErrorFallback onRetry={vi.fn()} standalone />);

    expect(screen.getByRole('main')).toContainElement(screen.getByRole('alert'));
  });

  it('sits in the content of the frame otherwise, with no landmark of its own', () => {
    renderWithProviders(<ErrorFallback onRetry={vi.fn()} />);

    expect(screen.queryByRole('main')).not.toBeInTheDocument();
  });
});
