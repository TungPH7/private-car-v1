import { describe, expect, it } from 'vitest';

import { RoutesIntro } from '~/features/routes/components/routes-intro';
import { renderWithProviders, screen } from '~/testing/render';

// Epic PCAR-52. The top of the route list (USR-ROUT01.2–.4): the label, the one H1 of the page with its highlighted
// words, and the description, in the words of the SEO section of the SPEC.

describe('<RoutesIntro />', () => {
  it('has the one H1 of the page, with its primary keyword, and the id that names the list', () => {
    renderWithProviders(<RoutesIntro titleId="routes-title" />);

    const heading = screen.getByRole('heading', { level: 1 });

    expect(heading).toHaveTextContent('Private car routes across Central Vietnam');
    expect(heading).toHaveAttribute('id', 'routes-title');
  });

  it('highlights the words its language marks, "Central Vietnam"', () => {
    renderWithProviders(<RoutesIntro titleId="routes-title" />);

    const accent = screen.getByText('Central Vietnam');

    expect(accent.tagName).toBe('SPAN');
    expect(accent.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('writes the H1 and the description of the SPEC in Vietnamese', () => {
    renderWithProviders(<RoutesIntro titleId="routes-title" />, { locale: 'vi' });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Tuyến xe riêng khắp miền Trung Việt Nam',
    );
    expect(screen.getByText('miền Trung').tagName).toBe('SPAN');
    expect(
      screen.getByText(
        'Giá cố định theo xe cho các chuyến xe riêng quanh Đà Nẵng, Hội An và Huế, xe 4 chỗ hoặc 7 chỗ. Chọn một tuyến để xem giá đã gồm những gì.',
      ),
    ).toBeInTheDocument();
  });

  it('has the label "Routes" above the H1, in the eyebrow style', () => {
    renderWithProviders(<RoutesIntro titleId="routes-title" />);

    expect(screen.getByText('Routes')).toHaveClass('ld-eyebrow');
  });

  it('has the description of the SPEC under the H1', () => {
    renderWithProviders(<RoutesIntro titleId="routes-title" />);

    expect(
      screen.getByText(
        'Fixed prices per car for private rides around Da Nang, Hoi An and Hue, in 4-seat and 7-seat cars. Choose a route to see what the price includes.',
      ),
    ).toBeInTheDocument();
  });

  it('lets the H1 break between words only in Japanese, which has no spaces', () => {
    const { container } = renderWithProviders(<RoutesIntro titleId="routes-title" />, {
      locale: 'ja',
    });

    expect(container.querySelector('h1 wbr')).not.toBeNull();
  });
});
