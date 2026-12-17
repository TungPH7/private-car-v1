import { describe, expect, it } from 'vitest';

import { RouteStops } from '~/features/routes/components/route-stops';
import { type PlaceRef, type RouteStop } from '~/lib/routes/route-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52, Story PCAR-70. The stops of a route page (USR-ROUT02.16; AC19, AC31): a section named "Stops along the
// way", an ordered list from the origin to the destination with the stops of the admin between them, each with a small
// photo, or the ld-photo placeholder when the place has none, its name and its short text; only the name when the text
// is empty. A route with no stop has no section. The car on the dashed line is decoration.

const HUE: PlaceRef = { id: 'p-hue', name: 'Hue', nameEn: 'Hue', isAirport: false };
const HOI_AN: PlaceRef = { id: 'p-hoi-an', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false };

const LANG_CO: RouteStop = {
  id: 'p-lang-co',
  name: 'Lang Co',
  description: 'A quiet lagoon village by a long white-sand beach.',
  image: { key: '5eed0000000000000000000000000105', width: 640, height: 640 },
};
const HAI_VAN: RouteStop = {
  id: 'p-hai-van',
  name: 'Hai Van Pass',
  description: 'The mountain pass between Hue and Da Nang, with wide views over the sea.',
  image: { key: '5eed0000000000000000000000000106', width: 640, height: 640 },
};
const MARBLE_MOUNTAINS: RouteStop = {
  id: 'p-marble',
  name: 'Marble Mountains',
  description: null,
  image: null,
};
const STOPS = [LANG_CO, HAI_VAN, MARBLE_MOUNTAINS];

/** The items of the list of the section. */
function items(): HTMLElement[] {
  return within(screen.getByRole('list')).getAllByRole('listitem');
}

describe('<RouteStops />', () => {
  it('AC19 is a section named by its H2, "Stops along the way", with an ordered list', () => {
    renderWithProviders(<RouteStops origin={HUE} destination={HOI_AN} stops={STOPS} />);

    expect(screen.getByRole('region', { name: 'Stops along the way' })).toContainElement(
      screen.getByRole('heading', { level: 2, name: 'Stops along the way' }),
    );
    expect(screen.getByRole('list').tagName).toBe('OL');
  });

  it('AC19 goes from the origin through the stops, in the order of the admin, to the destination', () => {
    renderWithProviders(<RouteStops origin={HUE} destination={HOI_AN} stops={STOPS} />);

    const all = items();
    expect(all.map((item) => item.querySelector('p, h3')?.textContent)).toEqual([
      'Hue',
      'Lang Co',
      'Hai Van Pass',
      'Marble Mountains',
      'Hoi An',
    ]);
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['Lang Co', 'Hai Van Pass', 'Marble Mountains']);
  });

  it('AC19 gives each stop its short text under its name', () => {
    renderWithProviders(<RouteStops origin={HUE} destination={HOI_AN} stops={STOPS} />);

    const langCo = items()[1];
    expect(langCo).toHaveTextContent(`Lang Co${LANG_CO.description ?? ''}`);
  });

  it('AC19 a stop with an empty text shows its name only', () => {
    renderWithProviders(
      <RouteStops
        origin={HUE}
        destination={HOI_AN}
        stops={[MARBLE_MOUNTAINS, { ...LANG_CO, description: '  ' }]}
      />,
    );

    const [, marble, langCo] = items();
    expect(marble?.querySelectorAll('p')).toHaveLength(0);
    expect(marble).toHaveTextContent(/^Marble Mountains$/);
    expect(langCo?.querySelectorAll('p')).toHaveLength(0);
  });

  it('AC19 shows the photo of a stop, lazy, with an empty alt as its name stands beside it', () => {
    const { container } = renderWithProviders(
      <RouteStops origin={HUE} destination={HOI_AN} stops={STOPS} />,
    );

    const photos = container.querySelectorAll('img');
    expect(photos).toHaveLength(2);
    for (const photo of photos) {
      expect(photo).toHaveAttribute('alt', '');
      expect(photo).toHaveAttribute('loading', 'lazy');
      expect(photo).toHaveClass('ld-timeline__photo');
    }
  });

  it('AC19 a stop whose place has no photo shows the ld-photo placeholder, hidden from screen readers', () => {
    renderWithProviders(<RouteStops origin={HUE} destination={HOI_AN} stops={STOPS} />);

    const marble = items()[3];
    expect(marble?.querySelector('img')).toBeNull();
    expect(marble?.querySelector('.ld-timeline__photo')).toHaveAttribute('aria-hidden', 'true');
  });

  it('AC19 a route with no stop has no section', () => {
    const { container } = renderWithProviders(
      <RouteStops origin={HUE} destination={HOI_AN} stops={[]} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('NFR23 draws the car on the line as decoration, hidden from screen readers', () => {
    const { container } = renderWithProviders(
      <RouteStops origin={HUE} destination={HOI_AN} stops={STOPS} />,
    );

    const car = container.querySelector('.ld-timeline__car');
    expect(car).toHaveAttribute('aria-hidden', 'true');
    expect(car?.querySelector('svg')).toHaveAttribute('data-icon', 'car');
  });

  it('writes its title in the language of the page', () => {
    renderWithProviders(<RouteStops origin={HUE} destination={HOI_AN} stops={STOPS} />, {
      locale: 'vi',
    });

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Điểm dừng dọc đường');
  });

  it('NFR11 shows markup in the text of a stop as text, never as HTML', () => {
    renderWithProviders(
      <RouteStops
        origin={HUE}
        destination={HOI_AN}
        stops={[{ ...LANG_CO, description: '<i>Lagoon</i>' }]}
      />,
    );

    expect(screen.getByText('<i>Lagoon</i>')).toBeInTheDocument();
    expect(document.querySelector('i')).toBeNull();
  });
});
