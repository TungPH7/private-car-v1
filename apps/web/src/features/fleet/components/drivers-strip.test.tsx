import { describe, expect, it, vi } from 'vitest';

import { DriversStrip } from '~/features/fleet/components/drivers-strip';
import { DEMO_AN, DEMO_BINH, DEMO_CHI } from '~/testing/drivers';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-154. The band "Meet the drivers" at the end of the page of the cars (USR-FLT01.9; AC5).

vi.mock('~/i18n/navigation', async () => {
  const { useLocale } = await import('next-intl');
  return {
    Link: ({ href, ...props }: { href: string }) => (
      <a href={`/${useLocale()}${href}`} {...props} />
    ),
  };
});

const DEMO_DUNG = { ...DEMO_AN, id: 'dung', firstName: 'Demo Dũng' };
const photosOf = (band: HTMLElement) =>
  [...band.querySelectorAll('img')].map((image) => image.getAttribute('src'));

describe('<DriversStrip />', () => {
  it('AC5 has a title, a line and the link to the page of the drivers', () => {
    renderWithProviders(<DriversStrip drivers={[DEMO_AN]} />, { locale: 'vi' });

    const band = screen.getByRole('region', { name: 'Làm quen với tài xế' });
    expect(within(band).getByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(band).toHaveTextContent(
      'Tài xế người địa phương, thuộc đường, và các ngôn ngữ họ nói được.',
    );
    expect(within(band).getByRole('link', { name: 'Xem tài xế' })).toHaveAttribute(
      'href',
      '/vi/drivers',
    );
  });

  it('AC5 has the small photos of the first three drivers at most, as decoration', () => {
    renderWithProviders(<DriversStrip drivers={[DEMO_CHI, DEMO_AN, DEMO_BINH, DEMO_DUNG]} />);

    const band = screen.getByRole('region', { name: 'Meet the drivers' });
    expect(photosOf(band)).toEqual(
      [DEMO_CHI, DEMO_AN, DEMO_BINH].map(({ photo }) => `/driver-photos/${photo.key}-small.jpg`),
    );
    expect(within(band).queryByRole('img')).not.toBeInTheDocument();
    expect(band).not.toHaveTextContent('Demo');
  });

  it('AC5 is not there when no driver shows', () => {
    renderWithProviders(<DriversStrip drivers={[]} />);

    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
