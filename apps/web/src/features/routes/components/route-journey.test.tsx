import { describe, expect, it } from 'vitest';

import { RouteJourney } from '~/features/routes/components/route-journey';
import { type PlaceRef, type RouteStop } from '~/lib/routes/route-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-140, Story PCAR-145. The stops of a route page as a journey (USR-ROUT02.16; AC15, AC16): a band with the H2
// "Stops along the way" and the sentence under it, then an ordered list from the origin, "Start", through the stops of
// the admin, "Stop 1 of 3" and on, to the destination, "Arrive". The columns, the car and the motion of the photos are
// in route-journey.module.test.ts.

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

/** The rows of the journey. */
function rows(): HTMLElement[] {
  return within(screen.getByRole('list')).getAllByRole('listitem');
}

/** The text of each part of a row, in the order of the HTML. */
function partsOf(row: HTMLElement | undefined): (string | null)[] {
  return Array.from(row?.querySelectorAll('p, h3') ?? [], (part) => part.textContent);
}

describe('<RouteJourney />', () => {
  it('AC15 is the section #stops on a band, named by its H2, with the sentence under it', () => {
    renderWithProviders(<RouteJourney origin={HUE} destination={HOI_AN} stops={STOPS} />);

    const section = screen.getByRole('region', { name: 'Stops along the way' });
    expect(section).toHaveAttribute('id', 'stops');
    expect(section.className).toMatch(/band/);
    expect(section).toContainElement(
      screen.getByRole('heading', { level: 2, name: 'Stops along the way' }),
    );
    expect(section).toContainElement(
      screen.getByText('In the order you pass them, from Hue to Hoi An.'),
    );
  });

  it('AC15 goes from the origin through the stops, in the order of the admin, to the destination', () => {
    renderWithProviders(<RouteJourney origin={HUE} destination={HOI_AN} stops={STOPS} />);

    expect(screen.getByRole('list').tagName).toBe('OL');
    expect(rows().map(partsOf)).toEqual([
      ['Hue Start'],
      ['Stop 1 of 3', 'Lang Co', LANG_CO.description],
      ['Stop 2 of 3', 'Hai Van Pass', HAI_VAN.description],
      ['Stop 3 of 3', 'Marble Mountains'],
      ['Hoi An Arrive'],
    ]);
  });

  it('AC15 names each stop, and nothing else of the list, in an H3', () => {
    renderWithProviders(<RouteJourney origin={HUE} destination={HOI_AN} stops={STOPS} />);

    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['Lang Co', 'Hai Van Pass', 'Marble Mountains']);
  });

  it('AC15 NFR3 loads the photo of a stop lazily, at the width it shows, with an empty alt', () => {
    const { container } = renderWithProviders(
      <RouteJourney origin={HUE} destination={HOI_AN} stops={STOPS} />,
    );

    const photos = container.querySelectorAll('img');
    expect(photos).toHaveLength(2);
    for (const photo of photos) {
      expect(photo).toHaveAttribute('alt', '');
      expect(photo).toHaveAttribute('loading', 'lazy');
      expect(photo).not.toHaveAttribute('fetchpriority');
      expect(photo).toHaveAttribute(
        'sizes',
        '(min-width: 1200px) 512px, (min-width: 900px) calc(50vw - 88px), calc(100vw - 76px)',
      );
    }
  });

  it('AC16 a stop with no photo has the placeholder in the box of the photo, hidden from screen readers', () => {
    const { container } = renderWithProviders(
      <RouteJourney origin={HUE} destination={HOI_AN} stops={[LANG_CO, MARBLE_MOUNTAINS]} />,
    );

    const marble = rows()[2];
    expect(marble?.querySelector('img')).toBeNull();
    const placeholder = marble?.querySelector('span[aria-hidden="true"]');
    const photo = container.querySelector('img');
    expect(photo?.classList).toHaveLength(1);
    expect(placeholder).toHaveClass(photo?.className ?? '-');
  });

  it.each([null, '', '  '])(
    'AC16 a stop with the text %j has its label and its name only',
    (description) => {
      renderWithProviders(
        <RouteJourney origin={HUE} destination={HOI_AN} stops={[{ ...LANG_CO, description }]} />,
      );

      expect(partsOf(rows()[1])).toEqual(['Stop 1 of 1', 'Lang Co']);
    },
  );

  it('AC16 a route with no stop has no band', () => {
    const { container } = renderWithProviders(
      <RouteJourney origin={HUE} destination={HOI_AN} stops={[]} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('hides the car from screen readers', () => {
    const { container } = renderWithProviders(
      <RouteJourney origin={HUE} destination={HOI_AN} stops={STOPS} />,
    );

    expect(container.querySelector('[data-icon="car"]')?.parentElement).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  // The strings of the table "Chuỗi" of the SPEC of PCAR-140, word for word.
  it.each([
    [
      'vi',
      'Điểm dừng dọc đường',
      'Theo thứ tự xe đi qua, từ Hue đến Hoi An.',
      'Điểm đi',
      'Điểm dừng 1/1',
      'Điểm đến',
    ],
    [
      'fr',
      'Arrêts en chemin',
      'Dans l’ordre de votre passage (Hue – Hoi An).',
      'Départ',
      'Arrêt 1 sur 1',
      'Arrivée',
    ],
    [
      'ja',
      '途中の立ち寄り先',
      'HueからHoi Anまで、通過する順にご案内します。',
      '出発',
      '立ち寄り先 1/1',
      '到着',
    ],
    [
      'ko',
      '가는 길의 정차 지점',
      'Hue에서 Hoi An까지, 지나가는 순서대로입니다.',
      '출발',
      '정차 지점 1/1',
      '도착',
    ],
    ['zh', '沿途停靠点', '从Hue到Hoi An，按途经顺序排列。', '出发', '第1站，共1站', '到达'],
  ] as const)(
    'AC15 speaks the language of the page: %s',
    (locale, title, lead, start, stop, end) => {
      renderWithProviders(<RouteJourney origin={HUE} destination={HOI_AN} stops={[LANG_CO]} />, {
        locale,
      });

      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(title);
      expect(screen.getByText(lead)).toBeInTheDocument();
      expect(rows().map((row) => partsOf(row)[0])).toEqual([`Hue ${start}`, stop, `Hoi An ${end}`]);
    },
  );

  it('NFR7 shows markup in the text of a stop as text, never as HTML', () => {
    renderWithProviders(
      <RouteJourney
        origin={HUE}
        destination={HOI_AN}
        stops={[{ ...LANG_CO, description: '<i>Lagoon</i>' }]}
      />,
    );

    expect(screen.getByText('<i>Lagoon</i>')).toBeInTheDocument();
    expect(document.querySelector('i')).toBeNull();
  });
});
