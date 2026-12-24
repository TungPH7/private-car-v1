import { describe, expect, it } from 'vitest';

import { RouteHero } from '~/features/routes/components/route-hero';
import { type RouteDetail } from '~/lib/routes/route-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52, Story PCAR-66. The top of a route page (USR-ROUT02.2–.7): the cover, or the ld-photo placeholder; the
// link back to the list; the name of the route, the one H1; the "from" price, the lowest of the cars with a price, with
// USD; the time and the distance; the chips of the cars and of the airport pickup (AC16, AC24, AC25).

/** Huế → Hội An in English, as in the example of AC16. */
const HUE_TO_HOI_AN: RouteDetail = {
  id: '01970000-0000-7000-8000-000000000203',
  slug: 'hue-to-hoi-an',
  name: 'Hue to Hoi An private car',
  origin: { id: 'p-hue', name: 'Hue', nameEn: 'Hue', isAirport: false },
  destination: { id: 'p-hoi-an', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false },
  distanceKm: 120,
  durationMinutes: 180,
  prices: [
    { vehicleType: 'seat-4', vnd: 1_200_000 },
    { vehicleType: 'seat-7', vnd: 1_500_000 },
  ],
  coverImage: { key: '5eed0000000000000000000000000003', width: 1280, height: 854 },
  alternates: [{ locale: 'en', slug: 'hue-to-hoi-an' }],
  seoTitle: 'Hue to Hoi An Private Car with Driver',
  seoDescription: 'Hue to Hoi An by private car over the Hai Van Pass.',
  intro: null,
  included: [],
  excluded: [],
  stops: [],
  airportPickup: null,
};

/** Text with the spaces of Intl as plain spaces. */
function plain(text: string | null): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

/** The "from" price of the top of the page, the price chip of the design system. */
function fromPrice(): HTMLElement {
  const chip = document.querySelector<HTMLElement>('.ld-price-chip');
  if (chip === null) throw new Error('no "from" price');
  return chip;
}

describe('<RouteHero />', () => {
  it('AC16 names the route in the one H1, the name of the route in the language of the page', () => {
    renderWithProviders(<RouteHero route={HUE_TO_HOI_AN} vndPerUsd={26_000} />);

    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Hue to Hoi An private car');
  });

  it('AC16 shows the cover first, with fetchpriority="high", not lazy, and the alt of the SEO section', () => {
    renderWithProviders(<RouteHero route={HUE_TO_HOI_AN} vndPerUsd={26_000} />);

    const cover = screen.getByRole('img', { name: 'Private car route from Hue to Hoi An' });
    expect(cover).toHaveAttribute('fetchpriority', 'high');
    expect(cover).not.toHaveAttribute('loading', 'lazy');
  });

  it('asks for the whole screen width of the cover on a phone, and 80% of it from 900px, the width of a desktop', () => {
    renderWithProviders(<RouteHero route={HUE_TO_HOI_AN} vndPerUsd={26_000} />);

    const cover = screen.getByRole('img', { name: 'Private car route from Hue to Hoi An' });
    expect(cover).toHaveAttribute('sizes', '(min-width: 900px) 80vw, 100vw');
  });

  it('AC16 a route with no cover shows the ld-photo placeholder, hidden from assistive technology', () => {
    const { container } = renderWithProviders(
      <RouteHero route={{ ...HUE_TO_HOI_AN, coverImage: null }} vndPerUsd={26_000} />,
    );

    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('links back to the route list of the language, "All routes"', () => {
    renderWithProviders(<RouteHero route={HUE_TO_HOI_AN} vndPerUsd={26_000} />, { locale: 'vi' });

    expect(screen.getByRole('link', { name: 'Tất cả tuyến' })).toHaveAttribute(
      'href',
      '/vi/routes',
    );
  });

  it('AC16 AC24 shows "from" the lowest price, with about how much in USD', () => {
    renderWithProviders(<RouteHero route={HUE_TO_HOI_AN} vndPerUsd={26_000} />);

    expect(plain(fromPrice().textContent)).toBe('from 1,200,000 VND (~$46)');
    expect(within(fromPrice()).getByText('(~$46)')).toHaveAttribute(
      'aria-label',
      'about 46 US dollars',
    );
  });

  it('AC24 writes the "from" price of /vi as Vietnamese writes it', () => {
    renderWithProviders(<RouteHero route={HUE_TO_HOI_AN} vndPerUsd={26_000} />, { locale: 'vi' });

    expect(plain(fromPrice().textContent)).toBe('từ 1.200.000 VND (~$46)');
  });

  it('AC16 with one price, still shows "from" with that price', () => {
    renderWithProviders(
      <RouteHero
        route={{ ...HUE_TO_HOI_AN, prices: [{ vehicleType: 'seat-7', vnd: 1_313_000 }] }}
        vndPerUsd={26_000}
      />,
    );

    expect(plain(fromPrice().textContent)).toBe('from 1,313,000 VND (~$51)');
  });

  it('AC25 with no exchange rate, the "from" price is in VND only', () => {
    renderWithProviders(<RouteHero route={HUE_TO_HOI_AN} vndPerUsd={null} />);

    expect(plain(fromPrice().textContent)).toBe('from 1,200,000 VND');
  });

  it('AC16 shows the time and the distance', () => {
    renderWithProviders(<RouteHero route={HUE_TO_HOI_AN} vndPerUsd={26_000} />);

    expect(screen.getByText('≈ 3 hours')).toBeInTheDocument();
    expect(plain(screen.getByText(/^120\skm$/).textContent)).toBe('120 km');
  });

  it('AC17 has a chip per car with a price, and no "Airport pickup" from a place that is not an airport', () => {
    renderWithProviders(
      <RouteHero
        route={{ ...HUE_TO_HOI_AN, prices: [{ vehicleType: 'seat-4', vnd: 1_200_000 }] }}
        vndPerUsd={26_000}
      />,
    );

    expect(screen.getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(['4 seats']);
  });

  it('adds the "Airport pickup" chip when the origin is an airport', () => {
    renderWithProviders(
      <RouteHero
        route={{
          ...HUE_TO_HOI_AN,
          origin: {
            id: 'p-dad',
            name: 'Da Nang Airport',
            nameEn: 'Da Nang Airport',
            isAirport: true,
          },
        }}
        vndPerUsd={26_000}
      />,
    );

    expect(screen.getAllByRole('listitem').map((chip) => chip.textContent)).toEqual([
      '4 seats',
      '7 seats',
      'Airport pickup',
    ]);
  });
});
