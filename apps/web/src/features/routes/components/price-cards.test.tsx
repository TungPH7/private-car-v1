import { describe, expect, it } from 'vitest';

import { PriceCards } from '~/features/routes/components/price-cards';
import { type RoutePrice } from '~/lib/routes/route-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-104, Story PCAR-112. The prices of a tour page (USR-TRIP02.12–.15; AC4): a section named by its H2, one card
// per car with a price, with the car, the price in VND and about how much in USD, and how many passengers it fits (AC17,
// AC24 and AC25 of PCAR-52); the note that the price is per car; and the form the page gives. A route page has a block
// of its own (route-prices.test.tsx).

/** The prices of AC24: 1,200,000 VND and 1,313,000 VND. */
const PRICES: readonly RoutePrice[] = [
  { vehicleType: 'seat-4', vnd: 1_200_000 },
  { vehicleType: 'seat-7', vnd: 1_313_000 },
];

/** What the page of a tour in English gives the block. */
const TOUR = {
  title: 'Prices by car',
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
  it('AC17 is a section named by its H2, "Prices by car"', () => {
    renderWithProviders(<PriceCards {...TOUR} vndPerUsd={26_000} />);

    expect(screen.getByRole('region', { name: 'Prices by car' })).toContainElement(
      screen.getByRole('heading', { level: 2, name: 'Prices by car' }),
    );
  });

  it('AC17 AC24 has a card per car with its name, its price in VND and USD, and how many it fits', () => {
    renderWithProviders(<PriceCards {...TOUR} vndPerUsd={26_000} />);

    expect(cards()).toEqual([
      ['4 seats', '1,200,000 VND', '~$46', 'Fits up to 3 passengers'],
      ['7 seats', '1,313,000 VND', '~$51', 'Fits up to 6 passengers'],
    ]);
    expect(screen.getByText('~$51')).toHaveAttribute('aria-label', 'about 51 US dollars');
  });

  it('AC17 AC24 writes the cards of /vi in Vietnamese', () => {
    renderWithProviders(<PriceCards {...TOUR} vndPerUsd={26_000} />, { locale: 'vi' });

    expect(cards()).toEqual([
      ['Xe 4 chỗ', '1.200.000 VND', '~$46', 'Hợp cho tối đa 3 khách'],
      ['Xe 7 chỗ', '1.313.000 VND', '~$51', 'Hợp cho tối đa 6 khách'],
    ]);
  });

  it('AC24 a car with no price has no card: no empty card, "0 VND" or "Contact"', () => {
    renderWithProviders(
      <PriceCards
        {...TOUR}
        prices={[{ vehicleType: 'seat-4', vnd: 1_200_000 }]}
        vndPerUsd={26_000}
      />,
    );

    expect(cards()).toEqual([['4 seats', '1,200,000 VND', '~$46', 'Fits up to 3 passengers']]);
  });

  it('AC25 with no exchange rate, the cards have no USD price', () => {
    renderWithProviders(<PriceCards {...TOUR} vndPerUsd={null} />);

    expect(cards()).toEqual([
      ['4 seats', '1,200,000 VND', 'Fits up to 3 passengers'],
      ['7 seats', '1,313,000 VND', 'Fits up to 6 passengers'],
    ]);
    expect(screen.getByRole('region', { name: 'Prices by car' })).not.toHaveTextContent('$');
  });

  it('says the price is per car, not per person', () => {
    renderWithProviders(<PriceCards {...TOUR} vndPerUsd={26_000} />);

    expect(screen.getByText('Price per car, not per person.')).toBeInTheDocument();
  });

  it('has what the page gives beside the cards, in the section, after the note (USR-TRIP02.15 of PCAR-104)', () => {
    renderWithProviders(
      <PriceCards {...TOUR} vndPerUsd={26_000}>
        <form aria-label="Book this day trip" />
      </PriceCards>,
    );

    const section = screen.getByRole('region', { name: 'Prices by car' });
    const form = within(section).getByRole('form', { name: 'Book this day trip' });
    expect(screen.getByText('Price per car, not per person.')).toAppearBefore(form);
  });
});
