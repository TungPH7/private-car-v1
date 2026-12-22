import { describe, expect, it } from 'vitest';

import { TourCard } from '~/features/day-trips/components/tour-card';
import { MORE_ROUTES_CARD_SIZES, MoreRoutes } from '~/features/routes/components/more-routes';
import { RouteCard } from '~/features/routes/components/route-card';
import { type PlaceRef, type RouteSummary } from '~/lib/routes/route-schema';
import { type TourSummary } from '~/lib/tours/tour-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// The other pages from the same place at the end of a route page (USR-ROUT02.18; AC20 of Epic PCAR-52) and of the page
// of a tour (USR-TRIP02.26; AC21 of Epic PCAR-104): a section named by its H2, the title it is given, and the cards of
// its items in the order they come, each named by an H3, as they sit under that H2 (SEO sections of both SPECs); a row
// that scrolls sideways on a phone, a group named by the title. Nothing with no item.

const AIRPORT: PlaceRef = {
  id: 'p-dad',
  name: 'Sân bay Đà Nẵng',
  nameEn: 'Da Nang Airport',
  isAirport: true,
};
const DA_NANG: PlaceRef = { id: 'p-dn', name: 'Đà Nẵng', nameEn: 'Da Nang', isAirport: false };
const HUE: PlaceRef = { id: 'p-hue', name: 'Huế', nameEn: 'Hue', isAirport: false };

const COVER = { key: '5eed0000000000000000000000000005', width: 1280, height: 854 };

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
    coverImage: COVER,
    alternates: [{ locale: 'vi', slug }],
  };
}

const TO_DA_NANG = fromAirport('san-bay-da-nang-di-da-nang', DA_NANG);
const TO_HUE = fromAirport('san-bay-da-nang-di-hue', HUE);

/** A visible tour from Huế, in Vietnamese. */
const FOUR_SITES: TourSummary = {
  id: 't-4',
  slug: 'hue-city-tour-4-diem',
  name: 'Huế City Tour – 4 Điểm',
  startPlace: { id: 'p-hue', name: 'Huế' },
  durationMinutes: 540,
  prices: [{ vehicleType: 'seat-4', vnd: 800_000 }],
  coverImage: COVER,
  alternates: [{ locale: 'vi', slug: 'hue-city-tour-4-diem' }],
};

const ROUTES_TITLE = 'Các tuyến khác từ Sân bay Đà Nẵng';
const TOURS_TITLE = 'Các tour khác từ Huế';

function renderRoutes(routes: readonly RouteSummary[]) {
  return renderWithProviders(
    <MoreRoutes
      title={ROUTES_TITLE}
      items={routes}
      renderCard={(route) => (
        <RouteCard
          route={route}
          vndPerUsd={26_000}
          headingLevel={3}
          sizes={MORE_ROUTES_CARD_SIZES}
        />
      )}
    />,
    { locale: 'vi' },
  );
}

function renderTours(tours: readonly TourSummary[]) {
  return renderWithProviders(
    <MoreRoutes
      title={TOURS_TITLE}
      items={tours}
      renderCard={(tour) => (
        <TourCard tour={tour} vndPerUsd={26_000} headingLevel={3} sizes={MORE_ROUTES_CARD_SIZES} />
      )}
    />,
    { locale: 'vi' },
  );
}

describe('<MoreRoutes />', () => {
  it('is a section named by its H2, the title it is given', () => {
    renderRoutes([TO_DA_NANG]);

    expect(screen.getByRole('region', { name: ROUTES_TITLE })).toContainElement(
      screen.getByRole('heading', { level: 2, name: ROUTES_TITLE }),
    );
  });

  it('has a card per item, in the order it is given, each named by an H3 that links to its page', () => {
    renderRoutes([TO_HUE, TO_DA_NANG]);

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
    renderRoutes([TO_HUE, TO_DA_NANG]);

    const row = screen.getByRole('group', { name: ROUTES_TITLE });
    expect(within(row).getAllByRole('listitem')).toHaveLength(2);
  });

  it('loads the photos of its cards lazily, with an empty alt, as only the cover of the page loads first', () => {
    const { container } = renderRoutes([TO_HUE, TO_DA_NANG]);

    const photos = Array.from(container.querySelectorAll('img'));
    expect(photos).toHaveLength(2);
    for (const photo of photos) {
      expect(photo).toHaveAttribute('alt', '');
      expect(photo).toHaveAttribute('loading', 'lazy');
      expect(photo).not.toHaveAttribute('fetchpriority', 'high');
    }
  });

  it('AC21 of PCAR-104 takes the cards of the day trips, each an H3 whose link is the name of the tour', () => {
    const { container } = renderTours([FOUR_SITES]);

    const section = screen.getByRole('region', { name: TOURS_TITLE });
    const title = within(section).getByRole('heading', { level: 3, name: FOUR_SITES.name });
    expect(within(title).getByRole('link', { name: FOUR_SITES.name })).toHaveAttribute(
      'href',
      '/vi/day-trips/hue-city-tour-4-diem',
    );
    const photo = container.querySelector('img');
    expect(photo).toHaveAttribute('loading', 'lazy');
    expect(photo).toHaveAttribute('sizes', MORE_ROUTES_CARD_SIZES);
    expect(photo).not.toHaveAttribute('fetchpriority', 'high');
  });

  it('is not there with no item', () => {
    const { container } = renderRoutes([]);

    expect(container).toBeEmptyDOMElement();
  });
});
