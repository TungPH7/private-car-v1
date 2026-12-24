import { describe, expect, it } from 'vitest';

import { AirportPickup } from '~/features/routes/components/airport-pickup';
import { type AirportPickup as AirportPickupModel, type PlaceRef } from '~/lib/routes/route-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// The airport pickup of a route page (USR-ROUT02.15; AC23 and AC31 of PCAR-52, AC14 of PCAR-140): when the origin is an
// airport with its "Đón sân bay" text in the language of the page, the section `airport`, named "Pickup at {airport}",
// with three steps in order, where the driver waits, how long we wait and what happens when the flight is late, each
// with its number, its title and the text of the admin. Any other route has no such section.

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

/** Each step as its parts: the number, the title and the text. */
function steps(): string[][] {
  return within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map((step) => Array.from(step.children).map((part) => part.textContent ?? ''));
}

describe('<AirportPickup />', () => {
  it('AC14 AC23 is the section "airport", named by its H2, "Pickup at" and the name of the airport', () => {
    renderWithProviders(<AirportPickup origin={DA_NANG_AIRPORT} pickup={PICKUP} />);

    const section = screen.getByRole('region', { name: 'Pickup at Da Nang Airport' });
    expect(section).toHaveAttribute('id', 'airport');
    expect(section).toContainElement(
      screen.getByRole('heading', { level: 2, name: 'Pickup at Da Nang Airport' }),
    );
  });

  it('AC14 AC23 has the three steps in order, each with its number, its title and the text of the admin', () => {
    renderWithProviders(<AirportPickup origin={DA_NANG_AIRPORT} pickup={PICKUP} />);

    expect(screen.getByRole('list').tagName).toBe('OL');
    expect(steps()).toEqual([
      ['1', 'Where your driver waits', PICKUP.whereDriverWaits],
      ['2', 'How long we wait', PICKUP.howLongWeWait],
      ['3', 'If your flight is late', PICKUP.ifFlightIsLate],
    ]);
  });

  it('AC14 hides the number of each step from screen readers, as the list tells the order, and has no "Step n"', () => {
    renderWithProviders(<AirportPickup origin={DA_NANG_AIRPORT} pickup={PICKUP} />);

    for (const number of ['1', '2', '3']) {
      expect(screen.getByText(number)).toHaveAttribute('aria-hidden', 'true');
    }
    expect(screen.getByRole('list')).not.toHaveTextContent(/step/i);
    expect(screen.getByRole('list').querySelector('svg')).toBeNull();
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
    expect(steps().map(([number, title]) => `${number} ${title}`)).toEqual([
      '1 Tài xế đợi ở đâu',
      '2 Chờ bao lâu',
      '3 Nếu chuyến bay trễ',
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
