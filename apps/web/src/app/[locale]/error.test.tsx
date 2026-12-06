import { describe, expect, it, vi } from 'vitest';

import { BrandNameProvider } from '~/features/site/components/brand-name';
import { renderWithProviders, screen } from '~/testing/render';

import LocaleError from './error';

const captureError = vi.hoisted(() => vi.fn());
vi.mock('~/lib/monitoring/capture-error', () => ({ captureError }));

// The page of a render error under [locale] (USR-ERR01 of PCAR-8, render error): the layout of the 404 page with no
// label, in the language of the URL, with "Try again" calling retry() of Next, a title that ends with the brand, and
// noindex (SEO section of the SPEC).
describe('[locale]/error.tsx', () => {
  it('shows the copy of the page of a render error in the language of the page, with no label', () => {
    renderWithProviders(<LocaleError error={new Error('boom')} retry={vi.fn()} />, {
      locale: 'vi',
    });

    expect(screen.getByRole('heading', { level: 1, name: 'Đã có lỗi' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Vui lòng thử lại sau giây lát.');
    expect(screen.getByRole('main')).not.toHaveTextContent('404');
  });

  it('calls retry() of Next when "Try again" is pressed', async () => {
    const retry = vi.fn();
    const { user } = renderWithProviders(<LocaleError error={new Error('boom')} retry={retry} />);

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(retry).toHaveBeenCalledOnce();
  });

  it('titles the page "Something went wrong · <brand>" and keeps it out of the index', () => {
    renderWithProviders(
      <BrandNameProvider brandName="Hoi An Cars">
        <LocaleError error={new Error('boom')} retry={vi.fn()} />
      </BrandNameProvider>,
    );

    expect(document.title).toBe('Something went wrong · Hoi An Cars');
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    );
  });

  it('reports the error with its digest to monitoring', () => {
    const error = Object.assign(new Error('boom'), { digest: '1194131643' });

    renderWithProviders(<LocaleError error={error} retry={vi.fn()} />);

    expect(captureError).toHaveBeenCalledWith(error, {
      source: 'react-error-boundary',
      digest: '1194131643',
    });
  });
});
