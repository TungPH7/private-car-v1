import { describe, expect, it } from 'vitest';

import { CARD_ROW_SIZES } from '~/features/routes/components/card-row';
import { MoreRoutes } from '~/features/routes/components/more-routes';
import { type PlaceRef, type RouteSummary } from '~/lib/routes/route-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// The other routes from the same origin at the end of a route page (USR-ROUT02.18; AC20 of Epic PCAR-52, AC20 of Epic
// PCAR-140): the section `more`, named by its H2, "More routes from {from}", and the white card of each route in the
// order they come, in a row that scrolls sideways on a phone. Nothing with no other route.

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
    prices: [{ vehicleType: 'seat-4', vnd: 1_300_000 }],
    coverImage: { key: '5eed0000000000000000000000000005', width: 1280, height: 854 },
    alternates: [{ locale: 'vi', slug }],
  };
}

const TO_DA_NANG = fromAirport('san-bay-da-nang-di-da-nang', DA_NANG);
const TO_HUE = fromAirport('san-bay-da-nang-di-hue', HUE);
const TITLE = 'Các tuyến khác từ Sân bay Đà Nẵng';

function renderRoutes(routes: readonly RouteSummary[], vndPerUsd: number | null = 26_000) {
  return renderWithProviders(
    <MoreRoutes origin={AIRPORT} routes={routes} vndPerUsd={vndPerUsd} />,
    { locale: 'vi' },
  );
}

describe('<MoreRoutes />', () => {
  it('is the section "more", named by its H2 with the origin', () => {
    renderRoutes([TO_DA_NANG]);

    const section = screen.getByRole('region', { name: TITLE });
    expect(section).toHaveAttribute('id', 'more');
    expect(section).toContainElement(screen.getByRole('heading', { level: 2, name: TITLE }));
  });

  it('has the white card of each route, in the order it is given, in a group named by the title', () => {
    renderRoutes([TO_HUE, TO_DA_NANG]);

    const cards = within(screen.getByRole('group', { name: TITLE })).getAllByRole('article');
    expect(
      cards.map((card) => within(card).getByRole('heading', { level: 3 }).textContent),
    ).toEqual(['Sân bay Đà Nẵng → Huế', 'Sân bay Đà Nẵng → Đà Nẵng']);
    for (const card of cards) expect(card).toHaveClass('ld-card');
  });

  it('gives its cards the exchange rate of the page, and the width they show at', () => {
    const { container } = renderRoutes([TO_HUE]);

    expect(screen.getByText('~$50')).toBeInTheDocument();
    expect(container.querySelector('img')).toHaveAttribute('sizes', CARD_ROW_SIZES);
  });

  it('has no USD price with no exchange rate', () => {
    const { container } = renderRoutes([TO_HUE], null);

    expect(container.textContent).not.toContain('$');
  });

  it('is not there with no other route', () => {
    const { container } = renderRoutes([]);

    expect(container).toBeEmptyDOMElement();
  });
});
