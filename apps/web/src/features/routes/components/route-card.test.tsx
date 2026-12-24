import { describe, expect, it } from 'vitest';

import { RouteCard } from '~/features/routes/components/route-card';
import { type RouteSummary } from '~/lib/routes/route-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52. The card of a route (USR-ROUT01.6–.11): the cover or the ld-photo placeholder, "origin → destination"
// as a heading that links to the route page, the time and the distance, the "Airport pickup" badge when the origin is
// an airport, and the price of each car that has one, in VND and about how much in USD (AC13, AC24, AC25).

const SIZES = '(min-width: 900px) 384px, 100vw';

/** Huế → Hội An of the dev seed, in Vietnamese: 3 hours, 120 km, both cars. */
const HUE_TO_HOI_AN: RouteSummary = {
  id: '01970000-0000-7000-8000-000000000203',
  slug: 'hue-di-hoi-an',
  name: 'Huế đi Hội An',
  origin: { id: 'p-hue', name: 'Huế', nameEn: 'Hue', isAirport: false },
  destination: { id: 'p-hoi-an', name: 'Hội An', nameEn: 'Hoi An', isAirport: false },
  distanceKm: 120,
  durationMinutes: 180,
  prices: [
    { vehicleType: 'seat-4', vnd: 1_200_000 },
    { vehicleType: 'seat-7', vnd: 1_313_000 },
  ],
  coverImage: { key: '5eed0000000000000000000000000003', width: 1280, height: 854 },
  alternates: [{ locale: 'vi', slug: 'hue-di-hoi-an' }],
};

/** Sân bay Đà Nẵng → Hội An in English: from an airport. */
const AIRPORT_TO_HOI_AN: RouteSummary = {
  ...HUE_TO_HOI_AN,
  id: '01970000-0000-7000-8000-000000000204',
  slug: 'da-nang-airport-to-hoi-an',
  name: 'Da Nang Airport to Hoi An',
  origin: { id: 'p-dad', name: 'Da Nang Airport', nameEn: 'Da Nang Airport', isAirport: true },
  destination: { id: 'p-hoi-an', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false },
  distanceKm: 35,
  durationMinutes: 50,
};

/** Đà Nẵng → Huế of the dev seed: the 4-seat car only, and no cover. */
const DA_NANG_TO_HUE: RouteSummary = {
  ...HUE_TO_HOI_AN,
  id: '01970000-0000-7000-8000-000000000206',
  slug: 'da-nang-to-hue',
  name: 'Da Nang to Hue',
  origin: { id: 'p-dn', name: 'Da Nang', nameEn: 'Da Nang', isAirport: false },
  destination: { id: 'p-hue', name: 'Hue', nameEn: 'Hue', isAirport: false },
  distanceKm: 100,
  durationMinutes: 150,
  prices: [{ vehicleType: 'seat-4', vnd: 1_200_000 }],
  coverImage: null,
};

/** The price columns of the card: each car, its VND price, and its USD price when there is one. */
function priceColumns(card: HTMLElement): string[][] {
  return Array.from(card.querySelectorAll('.ld-route-card__price')).map((column) =>
    Array.from(column.children).map((cell) => (cell.textContent ?? '').replace(/\s/g, ' ')),
  );
}

describe('<RouteCard />', () => {
  it('AC13 names the card "origin → destination" in the language of the page, an H2 linking to the route page by its slug', () => {
    renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
      { locale: 'vi' },
    );

    const heading = screen.getByRole('heading', { level: 2, name: 'Huế → Hội An' });

    expect(within(heading).getByRole('link', { name: 'Huế → Hội An' })).toHaveAttribute(
      'href',
      '/vi/routes/hue-di-hoi-an',
    );
  });

  it('takes the level of its heading, an H3 under "More routes from …" (USR-ROUT02.18)', () => {
    renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={3} sizes={SIZES} />,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Huế → Hội An' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('is one link, the name of the route: the card has a single tab stop', () => {
    renderWithProviders(
      <RouteCard route={AIRPORT_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('AC13 shows the time and the distance, "≈ 3 hours · 120 km"', () => {
    renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(screen.getByText('≈ 3 hours · 120 km')).toBeInTheDocument();
  });

  it('AC13 writes the time in hours and minutes of the language of the page, "≈ 2 giờ 30 phút · 100 km"', () => {
    renderWithProviders(
      <RouteCard route={DA_NANG_TO_HUE} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
      { locale: 'vi' },
    );

    expect(screen.getByText('≈ 2 giờ 30 phút · 100 km')).toBeInTheDocument();
  });

  it('AC13 has the "Airport pickup" badge when the origin is an airport', () => {
    renderWithProviders(
      <RouteCard route={AIRPORT_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(screen.getByText('Airport pickup')).toHaveClass('ld-route-card__badge');
  });

  it('AC13 has the badge in the language of the page, "Đón sân bay"', () => {
    renderWithProviders(
      <RouteCard route={AIRPORT_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
      { locale: 'vi' },
    );

    expect(screen.getByText('Đón sân bay')).toBeInTheDocument();
  });

  it('AC13 has no badge when the origin is not an airport', () => {
    const { container } = renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(container.querySelector('.ld-route-card__badge')).toBeNull();
    expect(screen.queryByText('Airport pickup')).toBeNull();
  });

  it('AC13 shows the cover of the route, with an empty alt as the link names the card', () => {
    const { container } = renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    const image = container.querySelector('img');

    expect(image).toHaveAttribute('alt', '');
    expect(image).toHaveClass('ld-route-card__media');
    expect(image).toHaveAttribute('sizes', SIZES);
  });

  it('AC13 shows the ld-photo placeholder, and no image, for a route with no cover', () => {
    const { container } = renderWithProviders(
      <RouteCard route={DA_NANG_TO_HUE} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.ld-route-card__media')).toHaveAttribute('aria-hidden', 'true');
  });

  it('AC24 shows each car with its price in VND as English writes it, and about how much in USD', () => {
    const { container } = renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(priceColumns(container)).toEqual([
      ['4 seats', '1,200,000 VND', '~$46'],
      ['7 seats', '1,313,000 VND', '~$51'],
    ]);
  });

  it('AC24 writes the VND price as Vietnamese does, "1.200.000 VND"', () => {
    const { container } = renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
      { locale: 'vi' },
    );

    expect(priceColumns(container)).toEqual([
      ['Xe 4 chỗ', '1.200.000 VND', '~$46'],
      ['Xe 7 chỗ', '1.313.000 VND', '~$51'],
    ]);
  });

  // Epic PCAR-140 (PCAR-144), AC1 and NFR9: the CSS of ld-vnd breaks the line, the text is one price.
  it('puts "VND" on a line of its own, in one element with the number and a no-break space', () => {
    const { container } = renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    const price = container.querySelector('dd.ld-vnd');

    expect(price?.textContent).toBe('1,200,000\u00a0VND');
    expect(price?.querySelector('.ld-vnd__amount')).toHaveTextContent('1,200,000');
    expect(price?.querySelector('.ld-vnd__unit')).toHaveTextContent('VND');
  });

  it('AC24 reads the USD price as "about 46 US dollars"', () => {
    renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(screen.getByText('~$46')).toHaveAttribute('aria-label', 'about 46 US dollars');
  });

  it('lists the prices as a description list, each car a term and its prices the definitions', () => {
    const { container } = renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    const list = container.querySelector('dl.ld-route-card__prices');

    expect(list?.querySelectorAll('dt')).toHaveLength(2);
    expect(list?.querySelectorAll('dd')).toHaveLength(4);
  });

  it('AC24 leaves out a car with no price: no empty column, "0 VND" or "Contact"', () => {
    const { container } = renderWithProviders(
      <RouteCard route={DA_NANG_TO_HUE} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(priceColumns(container)).toEqual([['4 seats', '1,200,000 VND', '~$46']]);
    expect(container.textContent).not.toMatch(/7 seats|(?<![\d.,])0\sVND|Contact/);
  });

  it('AC25 shows the VND prices only when the admin has set no exchange rate', () => {
    const { container } = renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={null} headingLevel={2} sizes={SIZES} />,
    );

    expect(priceColumns(container)).toEqual([
      ['4 seats', '1,200,000 VND'],
      ['7 seats', '1,313,000 VND'],
    ]);
    expect(container.textContent).not.toContain('$');
  });

  it('NFR5 loads its image lazily by default', () => {
    const { container } = renderWithProviders(
      <RouteCard route={HUE_TO_HOI_AN} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(container.querySelector('img')).toHaveAttribute('loading', 'lazy');
  });

  it('NFR5 loads the image of the first card first, with fetchpriority="high"', () => {
    const { container } = renderWithProviders(
      <RouteCard
        route={HUE_TO_HOI_AN}
        vndPerUsd={26_000}
        headingLevel={2}
        sizes={SIZES}
        imageLoading="priority"
      />,
    );

    expect(container.querySelector('img')).toHaveAttribute('fetchpriority', 'high');
  });

  it('NFR5 loads the image of the second card at once, with no fetch priority', () => {
    const { container } = renderWithProviders(
      <RouteCard
        route={HUE_TO_HOI_AN}
        vndPerUsd={26_000}
        headingLevel={2}
        sizes={SIZES}
        imageLoading="eager"
      />,
    );

    const image = container.querySelector('img');

    expect(image).toHaveAttribute('loading', 'eager');
    expect(image).not.toHaveAttribute('fetchpriority');
  });
});
