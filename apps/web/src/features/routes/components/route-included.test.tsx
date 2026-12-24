import { describe, expect, it } from 'vitest';

import { RouteIncluded } from '~/features/routes/components/route-included';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-140, Story PCAR-147. What the price of a route includes (USR-ROUT02.13, .14; AC13): the section `included`
// with one frame, a column per list that has a line, a ✓ or a ✗ before each line; nothing when both lists are empty. The
// lines themselves are those of checklist.test.tsx; the columns and the rule between them, e2e/route-prices.spec.ts.

const INCLUDED = ['Fuel and driver', 'Tolls and parking fees'];
const EXCLUDED = ['Entrance tickets', 'Meals'];

const section = () => screen.getByRole('region', { name: "What's included" });

/** The columns of the frame: the title of each, then its lines with the name of their mark. */
const columns = () =>
  within(section())
    .getAllByRole('heading', { level: 3 })
    .map((title) => [
      title.textContent,
      ...within(title.parentElement as HTMLElement)
        .getAllByRole('listitem')
        .map((line) => `${line.querySelector('svg')?.dataset.icon} ${line.textContent}`),
    ]);

describe('<RouteIncluded />', () => {
  it('AC13 is the section "included", named by its H2', () => {
    renderWithProviders(<RouteIncluded included={INCLUDED} excluded={EXCLUDED} />);

    expect(section()).toHaveAttribute('id', 'included');
    expect(within(section()).getByRole('heading', { level: 2 })).toHaveTextContent(
      "What's included",
    );
  });

  it('AC13 has both lists in one frame, a ✓ or a ✗ before each line', () => {
    renderWithProviders(<RouteIncluded included={INCLUDED} excluded={EXCLUDED} />);

    expect(section().querySelectorAll('.ld-checklist')).toHaveLength(1);
    expect(columns()).toEqual([
      ['Included', 'check Fuel and driver', 'check Tolls and parking fees'],
      ['Not included', 'x Entrance tickets', 'x Meals'],
    ]);
  });

  it.each([
    ['nothing not included', INCLUDED, [], 'Included'],
    ['nothing included', [], EXCLUDED, 'Not included'],
  ])('AC13 with %s, the frame has one column', (_case, included, excluded, title) => {
    renderWithProviders(<RouteIncluded included={included} excluded={excluded} />);

    expect(section().querySelector('.ld-checklist')?.children).toHaveLength(1);
    expect(columns().map(([name]) => name)).toEqual([title]);
  });

  it('AC13 with both lists empty, has nothing at all', () => {
    const { container } = renderWithProviders(<RouteIncluded included={[]} excluded={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
