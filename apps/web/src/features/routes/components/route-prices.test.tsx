import { describe, expect, it, vi } from 'vitest';

import { RoutePrices } from '~/features/routes/components/route-prices';
import { trackLead } from '~/lib/analytics/lead';
import { type PlaceRef, type RoutePrice } from '~/lib/routes/route-schema';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-140, Story PCAR-147. The prices of a route page (USR-ROUT02.9–.12; AC12): the section `prices`, named by its
// H2, with the note that the price is per car as a chip under it; a card per car with a price, with an icon per passenger
// it fits; and, from 900px, "Book by chat" with the chat buttons, which send generate_lead with `route_prices`. The
// widths, the columns and the sizes are in e2e/route-prices.spec.ts.

// The chat buttons send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const CHANNELS = buildContactLinks({ whatsapp: '15555550100', phone: '15555550102' });

const HUE: PlaceRef = { id: 'p-hue', name: 'Hue', nameEn: 'Hue', isAirport: false };
const HOI_AN: PlaceRef = { id: 'p-hoi-an', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false };

const FOUR_SEATS: RoutePrice = { vehicleType: 'seat-4', vnd: 1_300_000 };
const SEVEN_SEATS: RoutePrice = { vehicleType: 'seat-7', vnd: 1_600_000 };

const HUE_TO_HOI_AN = {
  origin: HUE,
  destination: HOI_AN,
  prices: [FOUR_SEATS, SEVEN_SEATS],
  vndPerUsd: 26_000,
  contactLinks: CHANNELS,
};

const section = (name = 'Prices: Hue to Hoi An') => screen.getByRole('region', { name });

const cards = () =>
  within(section())
    .getAllByRole('listitem')
    .filter((item) => item.classList.contains('ld-price-card'));

/** The text of each card, one line per part, with the spaces of Intl as plain spaces. */
const textOfCards = () =>
  cards().map((card) =>
    Array.from(card.children).map((part) => (part.textContent ?? '').replace(/\s/g, ' ')),
  );

/** The icons of one person of a part of a card. */
const people = (part: Element | null | undefined) =>
  part?.querySelectorAll('svg[data-icon="user"]') ?? [];

describe('<RoutePrices />', () => {
  it('AC12 is the section "prices", named by its H2, with the note as a chip right under it', () => {
    renderWithProviders(<RoutePrices {...HUE_TO_HOI_AN} />);

    expect(section()).toHaveAttribute('id', 'prices');
    const heading = within(section()).getByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent('Prices: Hue to Hoi An');
    const note = screen.getByText('Price per car, not per person.');
    expect(note).toHaveClass('ld-chip');
    expect(note.querySelector('svg')).toHaveAttribute('data-icon', 'car');
    expect(heading.nextElementSibling).toContainElement(note);
  });

  it('AC12 has a card per car: the car, its price in VND, in USD under it, and how many it fits', () => {
    renderWithProviders(<RoutePrices {...HUE_TO_HOI_AN} />);

    expect(textOfCards()).toEqual([
      ['4 seats', '1,300,000 VND', '~$50', 'Fits up to 3 passengers'],
      ['7 seats', '1,600,000 VND', '~$62', 'Fits up to 6 passengers'],
    ]);
    expect(screen.getByText('~$50')).toHaveAttribute('aria-label', 'about 50 US dollars');
  });

  it('AC12 draws 3 people on the 4-seat card and 6 on the 7-seat card, hidden from screen readers', () => {
    renderWithProviders(<RoutePrices {...HUE_TO_HOI_AN} />);

    const heads = cards().map((card) => card.firstElementChild);
    expect(heads.map((head) => people(head).length)).toEqual([3, 6]);
    for (const icon of heads.flatMap((head) => [...people(head)])) {
      expect(icon.closest('[aria-hidden="true"]')).not.toBeNull();
    }
    expect(cards().map((card) => people(card.lastElementChild).length)).toEqual([1, 1]);
  });

  it('AC23 has "VND" in a box of its own, which goes under an enlarged number that fills the card', () => {
    renderWithProviders(<RoutePrices {...HUE_TO_HOI_AN} />);

    const units = screen.getAllByText('VND');
    expect(units.map((unit) => unit.parentElement?.textContent)).toEqual([
      '1,300,000\u00a0VND',
      '1,600,000\u00a0VND',
    ]);
  });

  it('AC12 with one price, has one card and nothing in place of the other', () => {
    renderWithProviders(<RoutePrices {...HUE_TO_HOI_AN} prices={[SEVEN_SEATS]} />);

    expect(textOfCards()).toEqual([
      ['7 seats', '1,600,000 VND', '~$62', 'Fits up to 6 passengers'],
    ]);
    expect(cards()[0]?.parentElement?.children).toHaveLength(1);
  });

  it('AC12 with no exchange rate, the cards have no line of USD', () => {
    renderWithProviders(<RoutePrices {...HUE_TO_HOI_AN} vndPerUsd={null} />);

    expect(textOfCards()).toEqual([
      ['4 seats', '1,300,000 VND', 'Fits up to 3 passengers'],
      ['7 seats', '1,600,000 VND', 'Fits up to 6 passengers'],
    ]);
    expect(section()).not.toHaveTextContent('$');
  });

  it('AC12 writes the block in the language of the page', () => {
    renderWithProviders(
      <RoutePrices
        {...HUE_TO_HOI_AN}
        origin={{ ...HUE, name: 'Huế' }}
        destination={{ ...HOI_AN, name: 'Hội An' }}
      />,
      { locale: 'vi' },
    );

    const block = section('Giá xe Huế đi Hội An');
    expect(block).toHaveTextContent('Giá tính theo xe, không tính theo người.');
    expect(block).toHaveTextContent('Hợp cho tối đa 3 khách');
    expect(block).toHaveTextContent('Đặt xe qua chat');
  });

  it('AC12 has "Book by chat" and a button per channel, opening it with no message written in advance', () => {
    renderWithProviders(<RoutePrices {...HUE_TO_HOI_AN} />);

    expect(screen.getByText('Book by chat')).toBeInTheDocument();
    expect(
      screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Call', 'tel:+15555550102'],
    ]);
  });

  it('sends generate_lead with route_prices when a chat button is clicked', () => {
    renderWithProviders(<RoutePrices {...HUE_TO_HOI_AN} />);

    fireEvent.click(screen.getByRole('link', { name: 'WhatsApp' }));

    expect(trackLead).toHaveBeenCalledWith('whatsapp', 'route_prices');
  });

  it('with no channel, has no chat button nor "Book by chat"', () => {
    renderWithProviders(<RoutePrices {...HUE_TO_HOI_AN} contactLinks={[]} />);

    expect(within(section()).queryByRole('link')).toBeNull();
    expect(within(section()).queryByText('Book by chat')).toBeNull();
  });
});
