import { describe, expect, it } from 'vitest';

import { AirportPickup } from '~/features/routes/components/airport-pickup';
import { type AirportPickup as AirportPickupModel, type PlaceRef } from '~/lib/routes/route-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52, Story PCAR-70. The airport pickup of a route page (USR-ROUT02.15; AC23, AC31): when the origin is an
// airport with its "Đón sân bay" text in the language of the page, a section named "Pickup at {airport}" with three
// steps in order, where the driver waits, how long we wait and what happens when the flight is late, each with the text
// of the admin. Any other route has no such section.

const DA_NANG_AIRPORT: PlaceRef = {
  id: 'p-dad',
  name: 'Da Nang Airport',
  nameEn: 'Da Nang Airport',
  isAirport: true,
};

const PICKUP: AirportPickupModel = {
  whereDriverWaits:
    'Your driver waits at the arrivals exit of the terminal, holding a sign with your name.',
  howLongWeWait: 'We wait free of charge for up to 60 minutes after your flight lands.',
  ifFlightIsLate:
    'We follow your flight number, so if your flight is late we wait for it at no extra cost.',
};

/** Each step as its parts: the label, the title and the text. */
function steps(): string[][] {
  return within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map((step) =>
      Array.from(step.querySelectorAll('p, h3')).map((part) => part.textContent ?? ''),
    );
}

describe('<AirportPickup />', () => {
  it('AC23 is a section named by its H2, "Pickup at" and the name of the airport', () => {
    renderWithProviders(<AirportPickup origin={DA_NANG_AIRPORT} pickup={PICKUP} />);

    expect(screen.getByRole('region', { name: 'Pickup at Da Nang Airport' })).toContainElement(
      screen.getByRole('heading', { level: 2, name: 'Pickup at Da Nang Airport' }),
    );
  });

  it('AC23 has the three steps in order, each with its label, its title and the text of the admin', () => {
    renderWithProviders(<AirportPickup origin={DA_NANG_AIRPORT} pickup={PICKUP} />);

    expect(screen.getByRole('list').tagName).toBe('OL');
    expect(steps()).toEqual([
      ['Step 1', 'Where your driver waits', PICKUP.whereDriverWaits],
      ['Step 2', 'How long we wait', PICKUP.howLongWeWait],
      ['Step 3', 'If your flight is late', PICKUP.ifFlightIsLate],
    ]);
  });

  it('AC23 draws a pin, a clock and a plane in the circles of the steps, hidden from screen readers', () => {
    renderWithProviders(<AirportPickup origin={DA_NANG_AIRPORT} pickup={PICKUP} />);

    const icons = within(screen.getByRole('list'))
      .getAllByRole('listitem')
      .map((step) => step.querySelector('svg'));
    expect(icons.map((svg) => svg?.getAttribute('data-icon'))).toEqual(['pin', 'clock', 'plane']);
    for (const svg of icons) {
      expect(svg?.closest('[aria-hidden="true"]')).not.toBeNull();
    }
  });

  it('AC23 an origin that is not an airport has no section', () => {
    const { container } = renderWithProviders(
      <AirportPickup origin={{ ...DA_NANG_AIRPORT, isAirport: false }} pickup={PICKUP} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('AC23 an airport with no pickup text in the language of the page has no section', () => {
    const { container } = renderWithProviders(
      <AirportPickup origin={DA_NANG_AIRPORT} pickup={null} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('writes its titles in the language of the page, with the name of the airport in that language', () => {
    renderWithProviders(
      <AirportPickup origin={{ ...DA_NANG_AIRPORT, name: 'Sân bay Đà Nẵng' }} pickup={PICKUP} />,
      { locale: 'vi' },
    );

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Đón tại Sân bay Đà Nẵng');
    expect(steps().map(([label, title]) => `${label} ${title}`)).toEqual([
      'Bước 1 Tài xế đợi ở đâu',
      'Bước 2 Chờ bao lâu',
      'Bước 3 Nếu chuyến bay trễ',
    ]);
  });

  it('NFR11 shows markup in the text of the admin as text, never as HTML', () => {
    renderWithProviders(
      <AirportPickup
        origin={DA_NANG_AIRPORT}
        pickup={{ ...PICKUP, howLongWeWait: '<script>alert(1)</script>' }}
      />,
    );

    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument();
    expect(document.querySelector('script')).toBeNull();
  });
});
