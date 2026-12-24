import { describe, expect, it } from 'vitest';

import { PackageList } from '~/features/hourly-hire/components/package-list';
import { type HourlyPackage } from '~/lib/tours/tour-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-104, Story PCAR-118. The packages of the hourly car hire (USR-TRIP03.6–.12; AC11): a card per package in the
// order of the admin, named by its hours and its limit of kilometres, with the price of each car that has one, and of
// each extra hour and extra kilometre when the admin has set them.

/** The packages of the dev seed: 4 hours with every price, 8 hours with a 4-seat price only. */
const FOUR_HOURS: HourlyPackage = {
  id: 'package-4-hours',
  hours: 4,
  kmLimit: 50,
  prices: [
    { vehicleType: 'seat-4', vnd: 800_000, extraHourVnd: 150_000, extraKmVnd: 8_000 },
    { vehicleType: 'seat-7', vnd: 1_000_000, extraHourVnd: 200_000, extraKmVnd: 10_000 },
  ],
};
const EIGHT_HOURS: HourlyPackage = {
  id: 'package-8-hours',
  hours: 8,
  kmLimit: 100,
  prices: [{ vehicleType: 'seat-4', vnd: 1_300_000, extraHourVnd: null, extraKmVnd: null }],
};
const RATE = 26_000;

/** The text of each line of an element's descendants that match, with plain spaces. */
const textsOf = (root: Element, selector: string) =>
  Array.from(root.querySelectorAll(selector), (element) =>
    (element.textContent ?? '').replace(/\s/g, ' '),
  );

/** The card of a package, by its name. */
function cardOf(name: string): HTMLElement {
  const card = screen.getByRole('heading', { level: 3, name }).closest('article');
  if (!card) throw new Error(`no card of ${name}`);
  return card;
}

describe('<PackageList />', () => {
  it('AC11 has one card per package, in the order of the admin, in a list named by the H2', () => {
    renderWithProviders(<PackageList packages={[EIGHT_HOURS, FOUR_HOURS]} vndPerUsd={RATE} />);

    const list = screen.getByRole('list', { name: 'Packages and prices' });

    expect(
      within(list)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['8 hours · up to 100 km', '4 hours · up to 50 km']);
    expect(screen.getByRole('region', { name: 'Packages and prices' })).toBeInTheDocument();
  });

  it('AC11 shows the price of each car in VND and USD, and how many passengers it fits', () => {
    renderWithProviders(<PackageList packages={[FOUR_HOURS]} vndPerUsd={RATE} />);

    const card = cardOf('4 hours · up to 50 km');

    expect(textsOf(card, 'dt')).toEqual(['4 seats', '7 seats']);
    expect(textsOf(card, 'dd.ld-vnd')).toEqual(['800,000 VND', '1,000,000 VND']);
    expect(textsOf(card, '.ld-price-card__usd')).toEqual(['~$31', '~$38']);
    expect(textsOf(card, '.ld-price-card__fits')).toEqual([
      'Fits up to 3 passengers',
      'Fits up to 6 passengers',
    ]);
  });

  // Epic PCAR-140 (PCAR-144), AC1 and NFR9: only the price of the package has "VND" on a line of its own.
  it('keeps "VND" with the number by a no-break space, and on the same line in an extra price', () => {
    renderWithProviders(<PackageList packages={[FOUR_HOURS]} vndPerUsd={RATE} />);

    const card = cardOf('4 hours · up to 50 km');
    const extras = card.querySelector('.ld-package__extras');

    expect(card.querySelector('.ld-vnd')?.textContent).toBe('800,000\u00a0VND');
    expect(extras?.querySelector('.ld-vnd')).toBeNull();
    expect(extras?.querySelector('.ld-package__extra-value')?.textContent).toBe(
      '150,000\u00a0VND (~$6)',
    );
  });

  it('AC11 shows the price of an extra hour to the dollar and of an extra kilometre to the cent', () => {
    renderWithProviders(<PackageList packages={[FOUR_HOURS]} vndPerUsd={RATE} />);

    const card = cardOf('4 hours · up to 50 km');

    expect(textsOf(card, '.ld-package__extra')).toEqual([
      'Extra hour 150,000 VND (~$6)',
      'Extra km 8,000 VND (~$0.31)',
      'Extra hour 200,000 VND (~$8)',
      'Extra km 10,000 VND (~$0.38)',
    ]);
    expect(within(card).getByLabelText('about 0.31 US dollars')).toHaveTextContent('(~$0.31)');
  });

  it('AC11 writes ~$0,31 and the names of the lines in Vietnamese', () => {
    renderWithProviders(<PackageList packages={[FOUR_HOURS]} vndPerUsd={RATE} />, { locale: 'vi' });

    const card = cardOf('4 giờ · tối đa 50 km');

    expect(textsOf(card, 'dt')).toEqual(['Xe 4 chỗ', 'Xe 7 chỗ']);
    expect(textsOf(card, '.ld-package__extra').slice(0, 2)).toEqual([
      'Mỗi giờ vượt 150.000 VND (~$6)',
      'Mỗi km vượt 8.000 VND (~$0,31)',
    ]);
    expect(within(card).getByLabelText('khoảng 0,31 đô la Mỹ')).toBeInTheDocument();
  });

  it('AC11 has no block, line or empty text for a car with no price', () => {
    renderWithProviders(<PackageList packages={[EIGHT_HOURS]} vndPerUsd={RATE} />);

    const card = cardOf('8 hours · up to 100 km');

    expect(card.querySelectorAll('.ld-package__car')).toHaveLength(1);
    expect(card).not.toHaveTextContent(/7 seats|(?<![\d.,])0\sVND|Contact/);
  });

  it('AC11 has no line for an extra price left empty, and no rule for it when both are', () => {
    const [four] = FOUR_HOURS.prices;
    if (!four) throw new Error('no price');
    renderWithProviders(
      <PackageList
        packages={[EIGHT_HOURS, { ...FOUR_HOURS, prices: [{ ...four, extraHourVnd: null }] }]}
        vndPerUsd={RATE}
      />,
    );

    expect(cardOf('8 hours · up to 100 km').querySelector('.ld-package__extras')).toBeNull();
    expect(textsOf(cardOf('4 hours · up to 50 km'), '.ld-package__extra')).toEqual([
      'Extra km 8,000 VND (~$0.31)',
    ]);
  });

  it('shows VND only with no exchange rate', () => {
    renderWithProviders(<PackageList packages={[FOUR_HOURS]} vndPerUsd={null} />);

    expect(cardOf('4 hours · up to 50 km')).not.toHaveTextContent('$');
  });

  it('writes one hour in the singular, and the kilometres in the digits of the language', () => {
    const { rerender } = renderWithProviders(
      <PackageList packages={[{ ...EIGHT_HOURS, hours: 1, kmLimit: 1_000 }]} vndPerUsd={RATE} />,
    );
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('1 hour · up to 1,000 km');

    rerender(<PackageList packages={[EIGHT_HOURS]} vndPerUsd={RATE} />);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('8 hours · up to 100 km');
  });

  it('has the note that the price is per car, then the form the page gives it', () => {
    renderWithProviders(
      <PackageList packages={[FOUR_HOURS]} vndPerUsd={RATE}>
        <form aria-label="Book a package" />
      </PackageList>,
    );

    const section = screen.getByRole('region', { name: 'Packages and prices' });
    const note = within(section).getByText('Price per car, not per person.');

    expect(note.nextElementSibling).toBe(within(section).getByRole('form'));
  });
});
