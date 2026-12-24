import { describe, expect, it, vi } from 'vitest';

import { PriceCards } from '~/features/routes/components/price-cards';
import { trackLead } from '~/lib/analytics/lead';
import { type RoutePrice } from '~/lib/routes/route-schema';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52, Story PCAR-66. The prices of a route page (USR-ROUT02.9–.12): a section named "Prices: {from} to {to}",
// one card per car with a price, with the car, the price in VND and about how much in USD, and how many passengers it
// fits (AC17, AC24, AC25); the note that the price is per car; and, from 900px, the chat buttons, which send
// generate_lead with `route_prices` (plan of PCAR-52, "`lead_location` mới").

// The chat buttons send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const CHANNELS = buildContactLinks({ whatsapp: '15555550100', phone: '15555550102' });

/** The prices of AC24: 1,200,000 VND and 1,313,000 VND. */
const PRICES: readonly RoutePrice[] = [
  { vehicleType: 'seat-4', vnd: 1_200_000 },
  { vehicleType: 'seat-7', vnd: 1_313_000 },
];

/** What the page of Huế → Hội An in English gives the block. */
const HUE_TO_HOI_AN = {
  title: 'Prices: Hue to Hoi An',
  note: 'Price per car, not per person.',
  prices: PRICES,
};

/** The text of each card, one line per part, with the spaces of Intl as plain spaces. */
function cards(): string[][] {
  return screen
    .getAllByRole('listitem')
    .filter((item) => item.classList.contains('ld-price-card'))
    .map((card) =>
      Array.from(card.children).map((part) => (part.textContent ?? '').replace(/\s/g, ' ')),
    );
}

describe('<PriceCards />', () => {
  it('AC17 is a section named by its H2, "Prices: {from} to {to}"', () => {
    renderWithProviders(
      <PriceCards {...HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    expect(screen.getByRole('region', { name: 'Prices: Hue to Hoi An' })).toContainElement(
      screen.getByRole('heading', { level: 2, name: 'Prices: Hue to Hoi An' }),
    );
  });

  it('AC17 AC24 has a card per car with its name, its price in VND and USD, and how many it fits', () => {
    renderWithProviders(
      <PriceCards {...HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    expect(cards()).toEqual([
      ['4 seats', '1,200,000 VND', '~$46', 'Fits up to 3 passengers'],
      ['7 seats', '1,313,000 VND', '~$51', 'Fits up to 6 passengers'],
    ]);
    expect(screen.getByText('~$51')).toHaveAttribute('aria-label', 'about 51 US dollars');
  });

  it('AC17 AC24 writes the cards of /vi in Vietnamese', () => {
    renderWithProviders(
      <PriceCards {...HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
      { locale: 'vi' },
    );

    expect(cards()).toEqual([
      ['Xe 4 chỗ', '1.200.000 VND', '~$46', 'Hợp cho tối đa 3 khách'],
      ['Xe 7 chỗ', '1.313.000 VND', '~$51', 'Hợp cho tối đa 6 khách'],
    ]);
  });

  it('AC24 a car with no price has no card: no empty card, "0 VND" or "Contact"', () => {
    renderWithProviders(
      <PriceCards
        {...HUE_TO_HOI_AN}
        prices={[{ vehicleType: 'seat-4', vnd: 1_200_000 }]}
        vndPerUsd={26_000}
        contactLinks={CHANNELS}
      />,
    );

    expect(cards()).toEqual([['4 seats', '1,200,000 VND', '~$46', 'Fits up to 3 passengers']]);
  });

  it('AC25 with no exchange rate, the cards have no USD price', () => {
    renderWithProviders(<PriceCards {...HUE_TO_HOI_AN} vndPerUsd={null} contactLinks={CHANNELS} />);

    expect(cards()).toEqual([
      ['4 seats', '1,200,000 VND', 'Fits up to 3 passengers'],
      ['7 seats', '1,313,000 VND', 'Fits up to 6 passengers'],
    ]);
    expect(screen.getByRole('region', { name: 'Prices: Hue to Hoi An' })).not.toHaveTextContent(
      '$',
    );
  });

  it('says the price is per car, not per person', () => {
    renderWithProviders(
      <PriceCards {...HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    expect(screen.getByText('Price per car, not per person.')).toBeInTheDocument();
  });

  it('has "Book by chat" and a button per channel, opening it with no message written in advance', () => {
    renderWithProviders(
      <PriceCards {...HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    expect(screen.getByText('Book by chat')).toBeInTheDocument();
    expect(
      screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Call', 'tel:+15555550102'],
    ]);
  });

  it('sends generate_lead with route_prices when a chat button is clicked', () => {
    renderWithProviders(
      <PriceCards {...HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    fireEvent.click(screen.getByRole('link', { name: 'WhatsApp' }));

    expect(trackLead).toHaveBeenCalledWith('whatsapp', 'route_prices');
  });

  it.each([
    ['no channel', { contactLinks: [] }],
    ['no list of channels, as on a tour page', {}],
  ])('has no chat buttons, nor "Book by chat", with %s', (_case, props) => {
    renderWithProviders(<PriceCards {...HUE_TO_HOI_AN} vndPerUsd={26_000} {...props} />);

    const section = screen.getByRole('region', { name: 'Prices: Hue to Hoi An' });
    expect(within(section).queryByRole('link')).toBeNull();
    expect(within(section).queryByText('Book by chat')).toBeNull();
  });

  it('has what the page gives beside the cards, in the section, after the note (USR-TRIP02.15 of PCAR-104)', () => {
    renderWithProviders(
      <PriceCards {...HUE_TO_HOI_AN} vndPerUsd={26_000} stacked>
        <form aria-label="Book this day trip" />
      </PriceCards>,
    );

    const section = screen.getByRole('region', { name: 'Prices: Hue to Hoi An' });
    const form = within(section).getByRole('form', { name: 'Book this day trip' });
    expect(screen.getByText('Price per car, not per person.')).toAppearBefore(form);
  });
});
