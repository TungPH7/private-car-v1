import { describe, expect, it } from 'vitest';

import { TourCard } from '~/features/day-trips/components/tour-card';
import { type TourSummary } from '~/lib/tours/tour-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-104. The card of a day trip (USR-TRIP01.6–.10): the cover or the ld-photo placeholder, the name of the tour
// as a heading that links to the tour page, the start city and the duration, and the price of each car that has one, in
// VND and about how much in USD (AC1). It is the card of a route (ld-route-card) with no "Airport pickup" badge.

const SIZES = '(min-width: 900px) 384px, 100vw';

/** Huế City Tour – 3 điểm of the dev seed, in Vietnamese: 8 hours, both cars. */
const HUE_CITY_TOUR: TourSummary = {
  id: '01970000-0000-7000-8000-000000000501',
  slug: 'hue-city-tour-3-diem',
  name: 'Huế City Tour – 3 điểm',
  startPlace: { id: 'p-hue', name: 'Huế' },
  durationMinutes: 480,
  prices: [
    { vehicleType: 'seat-4', vnd: 700_000 },
    { vehicleType: 'seat-7', vnd: 800_000 },
  ],
  coverImage: { key: '5eed0000000000000000000000000601', width: 1280, height: 854 },
  alternates: [{ locale: 'vi', slug: 'hue-city-tour-3-diem' }],
};

/** Ngũ Hành Sơn of the dev seed, in English: the 4-seat car only, 2 hours 30 minutes, and no cover. */
const MARBLE_MOUNTAINS: TourSummary = {
  ...HUE_CITY_TOUR,
  id: '01970000-0000-7000-8000-000000000508',
  slug: 'da-nang-marble-mountains-tour',
  name: 'Marble Mountains Tour from Da Nang',
  startPlace: { id: 'p-dn', name: 'Da Nang' },
  durationMinutes: 150,
  prices: [{ vehicleType: 'seat-4', vnd: 600_000 }],
  coverImage: null,
};

/** The price columns of the card: each car, its VND price, and its USD price when there is one. */
function priceColumns(card: HTMLElement): string[][] {
  return Array.from(card.querySelectorAll('.ld-route-card__price')).map((column) =>
    Array.from(column.children).map((cell) => (cell.textContent ?? '').replace(/\s/g, ' ')),
  );
}

describe('<TourCard />', () => {
  it('AC1 names the card by the name of the tour, an H2 linking to the tour page by its slug', () => {
    renderWithProviders(
      <TourCard tour={HUE_CITY_TOUR} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
      { locale: 'vi' },
    );

    const heading = screen.getByRole('heading', { level: 2, name: 'Huế City Tour – 3 điểm' });

    expect(within(heading).getByRole('link', { name: 'Huế City Tour – 3 điểm' })).toHaveAttribute(
      'href',
      '/vi/day-trips/hue-city-tour-3-diem',
    );
  });

  it('takes the level of its heading, an H3 under "More day trips from {city}" (USR-TRIP02.26)', () => {
    renderWithProviders(
      <TourCard tour={HUE_CITY_TOUR} vndPerUsd={26_000} headingLevel={3} sizes={SIZES} />,
    );

    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Huế City Tour – 3 điểm');
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('is one link, the name of the tour: the card has a single tab stop', () => {
    renderWithProviders(
      <TourCard tour={HUE_CITY_TOUR} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('AC1 shows the start city and the duration as Vietnamese writes them, "Từ Huế · ≈ 8 giờ"', () => {
    renderWithProviders(
      <TourCard tour={HUE_CITY_TOUR} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
      { locale: 'vi' },
    );

    expect(screen.getByText('Từ Huế · ≈ 8 giờ')).toHaveClass('ld-route-card__meta');
  });

  it('AC1 writes a duration in hours and minutes of English, "From Da Nang · ≈ 2 hours 30 minutes"', () => {
    renderWithProviders(
      <TourCard tour={MARBLE_MOUNTAINS} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(screen.getByText('From Da Nang · ≈ 2 hours 30 minutes')).toBeInTheDocument();
  });

  it('AC1 has no "Airport pickup" badge', () => {
    const { container } = renderWithProviders(
      <TourCard tour={HUE_CITY_TOUR} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(container.querySelector('.ld-route-card__badge')).toBeNull();
    expect(screen.queryByText('Airport pickup')).toBeNull();
  });

  it('AC1 shows the cover of the tour, with an empty alt as the link names the card', () => {
    const { container } = renderWithProviders(
      <TourCard tour={HUE_CITY_TOUR} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    const image = container.querySelector('img');

    expect(image).toHaveAttribute('alt', '');
    expect(image).toHaveClass('ld-route-card__media');
    expect(image).toHaveAttribute('sizes', SIZES);
  });

  it('AC1 shows the ld-photo placeholder, and no image, for a tour with no cover', () => {
    const { container } = renderWithProviders(
      <TourCard tour={MARBLE_MOUNTAINS} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.ld-route-card__media')).toHaveAttribute('aria-hidden', 'true');
  });

  it('AC1 shows each car with its price in VND as Vietnamese writes it, and about how much in USD', () => {
    const { container } = renderWithProviders(
      <TourCard tour={HUE_CITY_TOUR} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
      { locale: 'vi' },
    );

    expect(priceColumns(container)).toEqual([
      ['Xe 4 chỗ', '700.000 VND', '~$27'],
      ['Xe 7 chỗ', '800.000 VND', '~$31'],
    ]);
    expect(screen.getByText('~$27')).toHaveAttribute('aria-label', 'khoảng 27 đô la Mỹ');
  });

  // Epic PCAR-140 (PCAR-144), AC1 and NFR9: the CSS of ld-vnd breaks the line, the text is one price.
  it('puts "VND" on a line of its own, in one element with the number and a no-break space', () => {
    const { container } = renderWithProviders(
      <TourCard tour={HUE_CITY_TOUR} vndPerUsd={26_000} headingLevel={2} sizes={SIZES} />,
    );

    const price = container.querySelector('dd.ld-vnd');

    expect(price?.textContent).toBe('700,000\u00a0VND');
    expect(price?.querySelector('.ld-vnd__amount')).toHaveTextContent('700,000');
    expect(price?.querySelector('.ld-vnd__unit')).toHaveTextContent('VND');
  });

  it('AC1 has no column for a car with no price, and no USD price with no exchange rate', () => {
    const { container } = renderWithProviders(
      <TourCard tour={MARBLE_MOUNTAINS} vndPerUsd={null} headingLevel={2} sizes={SIZES} />,
    );

    expect(priceColumns(container)).toEqual([['4 seats', '600,000 VND']]);
  });
});
