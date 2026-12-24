import { describe, expect, it } from 'vitest';

import { MoreDayTrips } from '~/features/day-trips/components/more-day-trips';
import { CARD_ROW_SIZES } from '~/features/routes/components/card-row';
import { type TourSummary } from '~/lib/tours/tour-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-104. The other day trips from the same city at the end of the page of a tour (USR-TRIP02.26; AC21): a
// section named by its H2 with the cards of the list of day trips in the order they come, each named by an H3, in a row
// that scrolls sideways on a phone, a group named by the title. Nothing with no other day trip.

/** A visible tour from Huế, in Vietnamese. */
function fromHue(slug: string, name: string): TourSummary {
  return {
    id: slug,
    slug,
    name,
    startPlace: { id: 'p-hue', name: 'Huế' },
    durationMinutes: 540,
    prices: [{ vehicleType: 'seat-4', vnd: 1_300_000 }],
    coverImage: { key: '5eed0000000000000000000000000005', width: 1280, height: 854 },
    alternates: [{ locale: 'vi', slug }],
  };
}

const FOUR_SITES = fromHue('hue-city-tour-4-diem', 'Huế City Tour – 4 Điểm');
const DMZ = fromHue('hue-dmz', 'Tour DMZ từ Huế');
const TITLE = 'Các tour khác từ Huế';

function renderTours(tours: readonly TourSummary[]) {
  return renderWithProviders(<MoreDayTrips title={TITLE} tours={tours} vndPerUsd={26_000} />, {
    locale: 'vi',
  });
}

describe('<MoreDayTrips />', () => {
  it('is a section named by its H2, the title it is given', () => {
    renderTours([FOUR_SITES]);

    expect(screen.getByRole('region', { name: TITLE })).toContainElement(
      screen.getByRole('heading', { level: 2, name: TITLE }),
    );
  });

  it('AC21 has the card of each tour in the order it is given, an H3 whose link is the name of the tour', () => {
    renderTours([DMZ, FOUR_SITES]);

    const group = screen.getByRole('group', { name: TITLE });
    const names = within(group).getAllByRole('heading', { level: 3 });
    expect(names.map((name) => name.textContent)).toEqual([DMZ.name, FOUR_SITES.name]);
    expect(within(names[1]!).getByRole('link', { name: FOUR_SITES.name })).toHaveAttribute(
      'href',
      '/vi/day-trips/hue-city-tour-4-diem',
    );
  });

  it('keeps the photo card of the list of day trips, with the exchange rate of the page', () => {
    renderTours([FOUR_SITES]);

    expect(screen.getByRole('article')).toHaveClass('ld-route-card');
    expect(screen.getByText('~$50')).toBeInTheDocument();
  });

  it('loads its photos lazily, with an empty alt, as only the cover of the page loads first', () => {
    const { container } = renderTours([DMZ, FOUR_SITES]);

    const photos = Array.from(container.querySelectorAll('img'));
    expect(photos).toHaveLength(2);
    for (const photo of photos) {
      expect(photo).toHaveAttribute('alt', '');
      expect(photo).toHaveAttribute('loading', 'lazy');
      expect(photo).toHaveAttribute('sizes', CARD_ROW_SIZES);
      expect(photo).not.toHaveAttribute('fetchpriority', 'high');
    }
  });

  it('is not there with no other day trip', () => {
    const { container } = renderTours([]);

    expect(container).toBeEmptyDOMElement();
  });
});
