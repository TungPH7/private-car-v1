import { describe, expect, it } from 'vitest';

import { ReturnTripLink } from '~/features/routes/components/return-trip-link';
import { type RouteSummary } from '~/lib/routes/route-schema';
import { renderWithProviders, screen } from '~/testing/render';

// The link to the way back at the end of a route page (USR-ROUT02.17; AC20 of Epic PCAR-52, AC19 of Epic PCAR-140): a
// card that is one link, with the eyebrow "Return trip" and the name of that route, its H1 (SEO sections of both SPECs,
// USR-ROUT02, "Internal links"), to its page by the slug of the language; nothing when the way back does not show there.

/** Hội An → Đà Nẵng of the dev seed, in Vietnamese. */
const HOI_AN_TO_DA_NANG: RouteSummary = {
  id: '01970000-0000-7000-8000-000000000202',
  slug: 'hoi-an-di-da-nang',
  name: 'Xe riêng Hội An đi Đà Nẵng',
  origin: { id: 'p-ha', name: 'Hội An', nameEn: 'Hoi An', isAirport: false },
  destination: { id: 'p-dn', name: 'Đà Nẵng', nameEn: 'Da Nang', isAirport: false },
  distanceKm: 30,
  durationMinutes: 60,
  prices: [{ vehicleType: 'seat-4', vnd: 400_000 }],
  coverImage: null,
  alternates: [{ locale: 'vi', slug: 'hoi-an-di-da-nang' }],
};

describe('<ReturnTripLink />', () => {
  it('is one link to the page of the way back by its slug, whose text has the name of that route', () => {
    renderWithProviders(<ReturnTripLink route={HOI_AN_TO_DA_NANG} />, { locale: 'vi' });

    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(
      screen.getByRole('link', { name: 'Chiều ngược lại Xe riêng Hội An đi Đà Nẵng' }),
    ).toHaveAttribute('href', '/vi/routes/hoi-an-di-da-nang');
  });

  it('is the whole card: the eyebrow, the name and the arrow are in the link', () => {
    const { container } = renderWithProviders(<ReturnTripLink route={HOI_AN_TO_DA_NANG} />);

    const link = screen.getByRole('link');
    expect(container.firstElementChild).toBe(link);
    expect(link).toContainElement(screen.getByText('Return trip'));
    expect(link).toContainElement(screen.getByText('Xe riêng Hội An đi Đà Nẵng'));
    expect(link.querySelector('svg')).not.toBeNull();
  });

  it('is no heading: the end of the page has its H2 for the routes from the same origin only', () => {
    renderWithProviders(<ReturnTripLink route={HOI_AN_TO_DA_NANG} />);

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('keeps its arrow from assistive technology', () => {
    const { container } = renderWithProviders(<ReturnTripLink route={HOI_AN_TO_DA_NANG} />);

    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('is not there when the way back does not show in the language of the page', () => {
    const { container } = renderWithProviders(<ReturnTripLink route={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
