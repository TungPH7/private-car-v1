import { describe, expect, it } from 'vitest';

import { TourHero } from '~/features/day-trips/components/tour-hero';
import { type TourDetail } from '~/lib/tours/tour-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-104, Story PCAR-112. The top of a tour page (USR-TRIP02.2–.7; AC4): the cover, or the ld-photo placeholder;
// the link back to the list; the name of the tour, the one H1; the "from" price, the lowest of the cars with a price;
// the duration and the hotel pickup; the chips of the cars with a price.

/** Hue City Tour – 3 Sites, as in the example of AC4. */
const HUE_CITY_TOUR: TourDetail = {
  id: 'tour-hue-3',
  slug: 'hue-city-tour-3-sites',
  name: 'Hue City Tour – 3 Sites',
  startPlace: { id: 'place-hue', name: 'Hue' },
  durationMinutes: 480,
  prices: [
    { vehicleType: 'seat-4', vnd: 700_000 },
    { vehicleType: 'seat-7', vnd: 800_000 },
  ],
  coverImage: { key: '5eed0000000000000000000000000012', width: 1280, height: 854 },
  alternates: [{ locale: 'en', slug: 'hue-city-tour-3-sites' }],
  nameEn: 'Hue City Tour – 3 Sites',
  seoTitle: 'Hue City Tour, 3 Sites by Private Car',
  seoDescription: 'Hue City Tour by private car and driver.',
  intro: null,
  included: [],
  excluded: [],
  itinerary: [],
};

/** Text with the spaces of Intl as plain spaces. */
function plain(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

function fromPrice(): string {
  return plain(document.querySelector('.ld-price-chip')?.textContent);
}

function chips(): string[] {
  return within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map((chip) => plain(chip.textContent));
}

describe('<TourHero />', () => {
  it('AC4 names the tour in the one H1', () => {
    renderWithProviders(<TourHero tour={HUE_CITY_TOUR} vndPerUsd={26_000} />);

    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Hue City Tour – 3 Sites',
    ]);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('AC4 shows the cover first, with fetchpriority="high", not lazy, its alt the name of the tour', () => {
    renderWithProviders(<TourHero tour={HUE_CITY_TOUR} vndPerUsd={26_000} />);

    const cover = screen.getByRole('img', { name: 'Hue City Tour – 3 Sites' });
    expect(cover).toHaveAttribute('fetchpriority', 'high');
    expect(cover).not.toHaveAttribute('loading', 'lazy');
    expect(cover).toHaveAttribute('sizes', '(min-width: 900px) 80vw, 100vw');
  });

  it('AC4 a tour with no cover shows the ld-photo placeholder, hidden from assistive technology', () => {
    const { container } = renderWithProviders(
      <TourHero tour={{ ...HUE_CITY_TOUR, coverImage: null }} vndPerUsd={26_000} />,
    );

    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('links back to the tour list of the language', () => {
    renderWithProviders(<TourHero tour={HUE_CITY_TOUR} vndPerUsd={26_000} />, { locale: 'vi' });

    expect(screen.getByRole('link', { name: 'Tất cả tour trong ngày' })).toHaveAttribute(
      'href',
      '/vi/day-trips',
    );
  });

  it('AC4 shows the lowest price with USD, the duration and the hotel pickup in the start city', () => {
    renderWithProviders(<TourHero tour={HUE_CITY_TOUR} vndPerUsd={26_000} />);

    expect(fromPrice()).toBe('from ₫700,000 (~$27)');
    expect(plain(screen.getByText(/8 hours/).textContent)).toBe('≈ 8 hours');
    expect(screen.getByText('Hotel pickup in Hue')).toBeInTheDocument();
  });

  it('AC4 writes them in Vietnamese on /vi', () => {
    renderWithProviders(
      <TourHero
        tour={{ ...HUE_CITY_TOUR, startPlace: { id: 'place-hue', name: 'Huế' } }}
        vndPerUsd={26_000}
      />,
      { locale: 'vi' },
    );

    expect(fromPrice()).toBe('từ 700.000 ₫ (~$27)');
    expect(plain(screen.getByText(/8 giờ/).textContent)).toBe('≈ 8 giờ');
    expect(screen.getByText('Đón tại khách sạn ở Huế')).toBeInTheDocument();
    expect(chips()).toEqual(['Xe 4 chỗ', 'Xe 7 chỗ']);
  });

  it('writes the price in VND only with no exchange rate', () => {
    renderWithProviders(<TourHero tour={HUE_CITY_TOUR} vndPerUsd={null} />);

    expect(fromPrice()).toBe('from ₫700,000');
  });

  it('AC4 has a chip only for a car with a price', () => {
    renderWithProviders(
      <TourHero
        tour={{ ...HUE_CITY_TOUR, prices: [{ vehicleType: 'seat-4', vnd: 700_000 }] }}
        vndPerUsd={26_000}
      />,
    );

    expect(chips()).toEqual(['4 seats']);
  });
});
