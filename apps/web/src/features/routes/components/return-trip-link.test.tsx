import { describe, expect, it } from 'vitest';

import { ReturnTripLink } from '~/features/routes/components/return-trip-link';
import { type RouteSummary } from '~/lib/routes/route-schema';
import { renderWithProviders, screen } from '~/testing/render';

// Epic PCAR-52. The link to the way back at the end of a route page (USR-ROUT02.17; AC20): a card with the eyebrow
// "Return trip" and the name of that route, its H1, as the text of the link (SEO section of the SPEC, USR-ROUT02,
// "Internal links"), to its page by the slug of the language; nothing when the way back does not show in the language.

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
  it('AC20 links to the page of the way back by its slug, with the name of that route as the text of the link', () => {
    renderWithProviders(<ReturnTripLink route={HOI_AN_TO_DA_NANG} />, { locale: 'vi' });

    expect(
      screen.getByRole('link', { name: 'Xe riêng Hội An đi Đà Nẵng', exact: true }),
    ).toHaveAttribute('href', '/vi/routes/hoi-an-di-da-nang');
  });

  it('says it is the return trip, in the language of the page, before the link', () => {
    const { container } = renderWithProviders(<ReturnTripLink route={HOI_AN_TO_DA_NANG} />, {
      locale: 'vi',
    });

    expect(container).toHaveTextContent(/^Chiều ngược lạiXe riêng Hội An đi Đà Nẵng$/);
  });

  it('is no heading: the end of the page has its H2 for the routes from the same origin only', () => {
    renderWithProviders(<ReturnTripLink route={HOI_AN_TO_DA_NANG} />);

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('keeps its arrow from assistive technology', () => {
    const { container } = renderWithProviders(<ReturnTripLink route={HOI_AN_TO_DA_NANG} />);

    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('AC20 is not there when the way back does not show in the language of the page', () => {
    const { container } = renderWithProviders(<ReturnTripLink route={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
