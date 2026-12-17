import { describe, expect, it } from 'vitest';

import { MoreRoutes } from '~/features/routes/components/more-routes';
import { type PlaceRef, type RouteSummary } from '~/lib/routes/route-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52. The other routes from the same origin at the end of a route page (USR-ROUT02.18; AC20): a section with
// the H2 "More routes from {from}", and the cards of the route list in the order they come, each named by an H3, as
// they sit under that H2 (SEO section of the SPEC, USR-ROUT02, "Cấp tiêu đề"); a row that scrolls sideways on a phone,
// a group named by the title. Nothing when no other route starts there.

const AIRPORT: PlaceRef = {
  id: 'p-dad',
  name: 'Sân bay Đà Nẵng',
  nameEn: 'Da Nang Airport',
  isAirport: true,
};
const DA_NANG: PlaceRef = { id: 'p-dn', name: 'Đà Nẵng', nameEn: 'Da Nang', isAirport: false };
const HUE: PlaceRef = { id: 'p-hue', name: 'Huế', nameEn: 'Hue', isAirport: false };

/** A visible route from Da Nang Airport, in Vietnamese. */
function fromAirport(slug: string, destination: PlaceRef): RouteSummary {
  return {
    id: slug,
    slug,
    name: `Xe đưa đón sân bay Đà Nẵng đi ${destination.name}`,
    origin: AIRPORT,
    destination,
    distanceKm: 5,
    durationMinutes: 20,
    prices: [
      { vehicleType: 'seat-4', vnd: 250_000 },
      { vehicleType: 'seat-7', vnd: 350_000 },
    ],
    coverImage: { key: '5eed0000000000000000000000000005', width: 1280, height: 854 },
    alternates: [{ locale: 'vi', slug }],
  };
}

const TO_DA_NANG = fromAirport('san-bay-da-nang-di-da-nang', DA_NANG);
const TO_HUE = fromAirport('san-bay-da-nang-di-hue', HUE);

describe('<MoreRoutes />', () => {
  it('AC20 is a section named by its H2, "More routes from" the origin in the language of the page', () => {
    renderWithProviders(<MoreRoutes origin={AIRPORT} routes={[TO_DA_NANG]} vndPerUsd={26_000} />, {
      locale: 'vi',
    });

    expect(
      screen.getByRole('region', { name: 'Các tuyến khác từ Sân bay Đà Nẵng' }),
    ).toContainElement(
      screen.getByRole('heading', { level: 2, name: 'Các tuyến khác từ Sân bay Đà Nẵng' }),
    );
  });

  it('AC20 has a card per route, in the order it is given, each named by an H3 that links to its page', () => {
    renderWithProviders(
      <MoreRoutes origin={AIRPORT} routes={[TO_HUE, TO_DA_NANG]} vndPerUsd={26_000} />,
      { locale: 'vi' },
    );

    const titles = screen.getAllByRole('heading', { level: 3 });
    expect(titles.map((title) => title.textContent)).toEqual([
      'Sân bay Đà Nẵng → Huế',
      'Sân bay Đà Nẵng → Đà Nẵng',
    ]);
    expect(within(titles[1]!).getByRole('link')).toHaveAttribute(
      'href',
      '/vi/routes/san-bay-da-nang-di-da-nang',
    );
  });

  it('holds the cards in a group named by the title, the row that scrolls sideways on a phone', () => {
    renderWithProviders(
      <MoreRoutes origin={AIRPORT} routes={[TO_HUE, TO_DA_NANG]} vndPerUsd={26_000} />,
    );

    const row = screen.getByRole('group', { name: 'More routes from Sân bay Đà Nẵng' });
    expect(within(row).getAllByRole('listitem')).toHaveLength(2);
  });

  it('loads the photos of its cards lazily, with an empty alt, as only the cover of the page loads first', () => {
    const { container } = renderWithProviders(
      <MoreRoutes origin={AIRPORT} routes={[TO_HUE, TO_DA_NANG]} vndPerUsd={26_000} />,
    );

    const photos = Array.from(container.querySelectorAll('img'));
    expect(photos).toHaveLength(2);
    for (const photo of photos) {
      expect(photo).toHaveAttribute('alt', '');
      expect(photo).toHaveAttribute('loading', 'lazy');
      expect(photo).not.toHaveAttribute('fetchpriority', 'high');
    }
  });

  it('AC20 is not there when no other route starts at the origin', () => {
    const { container } = renderWithProviders(
      <MoreRoutes origin={AIRPORT} routes={[]} vndPerUsd={26_000} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
