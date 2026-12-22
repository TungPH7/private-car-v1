import { describe, expect, it } from 'vitest';

import { TourItinerary } from '~/features/day-trips/components/tour-itinerary';
import { type ItineraryItem } from '~/lib/tours/tour-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-104, Story PCAR-112. The itinerary of a tour page (USR-TRIP02.9–.11; AC5): the rows in the order of the
// admin, a place with its photo, name and short text, or free text, each after its time when it has one.

const ITINERARY: readonly ItineraryItem[] = [
  { kind: 'TEXT', time: '08:00', text: 'Pickup at your hotel' },
  {
    kind: 'PLACE',
    time: '08:30',
    place: {
      id: 'place-citadel',
      name: 'Imperial City',
      description: 'The walled palace of the Nguyen kings.',
      image: { key: '5eed0000000000000000000000000012', width: 1280, height: 854 },
    },
  },
  {
    kind: 'PLACE',
    time: null,
    place: { id: 'place-tomb', name: 'Tomb of Tu Duc', description: null, image: null },
  },
  { kind: 'TEXT', time: null, text: 'Lunch' },
];

function rows(): HTMLElement[] {
  return within(screen.getByRole('list')).getAllByRole('listitem');
}

describe('<TourItinerary />', () => {
  it('AC5 is a section named by its H2, in the language of the page', () => {
    renderWithProviders(<TourItinerary itinerary={ITINERARY} />, { locale: 'vi' });

    expect(screen.getByRole('region', { name: 'Lịch trình' })).toContainElement(
      screen.getByRole('heading', { level: 2, name: 'Lịch trình' }),
    );
  });

  it('AC5 lists the rows in the order of the admin, the time first when there is one', () => {
    renderWithProviders(<TourItinerary itinerary={ITINERARY} />);

    expect(screen.getByRole('list').tagName).toBe('OL');
    expect(rows().map((row) => row.textContent)).toEqual([
      '08:00 · Pickup at your hotel',
      '08:30Imperial CityThe walled palace of the Nguyen kings.',
      'Tomb of Tu Duc',
      'Lunch',
    ]);
  });

  it('AC5 names a place in an H3, and a free text in a paragraph with no heading', () => {
    renderWithProviders(<TourItinerary itinerary={ITINERARY} />);

    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['Imperial City', 'Tomb of Tu Duc']);
    expect(screen.getByText('Lunch').tagName).toBe('P');
  });

  it('shows a lazy photo with an empty alt, or the placeholder for a place with no photo', () => {
    const { container } = renderWithProviders(<TourItinerary itinerary={ITINERARY} />);

    const photos = container.querySelectorAll('img');
    expect(photos).toHaveLength(1);
    expect(photos[0]).toHaveAttribute('alt', '');
    expect(photos[0]).toHaveAttribute('loading', 'lazy');
    expect(photos[0]).toHaveAttribute('sizes', '(min-width: 600px) 96px, 72px');
    expect(rows()[2]?.querySelector('.ld-timeline__photo')).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows markup in a free text as text, never as HTML', () => {
    renderWithProviders(
      <TourItinerary itinerary={[{ kind: 'TEXT', time: null, text: '<b>Lunch</b>' }]} />,
    );

    expect(screen.getByText('<b>Lunch</b>')).toBeInTheDocument();
  });

  it('hides the car of the line from screen readers', () => {
    const { container } = renderWithProviders(<TourItinerary itinerary={ITINERARY} />);

    expect(container.querySelector('.ld-timeline__car')).toHaveAttribute('aria-hidden', 'true');
  });

  it('AC5 shows nothing at all for a tour with no row', () => {
    renderWithProviders(<TourItinerary itinerary={[]} />);

    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('heading')).toBeNull();
  });
});
