import { describe, expect, it } from 'vitest';

import { RouteLine } from '~/features/routes/components/route-line';
import { renderWithProviders, screen } from '~/testing/render';

// Epic PCAR-140, Story PCAR-146. The line of a route (USR-ROUT02.6; AC7): the origin, a dashed line with one dot per
// stop, the destination. It is decoration: the H1 and the summary sentence say the same.

function line(container: HTMLElement): HTMLElement {
  const element = container.querySelector<HTMLElement>('[aria-hidden="true"]');
  if (element === null) throw new Error('no line hidden from assistive technology');
  return element;
}

describe('<RouteLine />', () => {
  it.each([0, 3, 20])('AC7 has one dot per stop, between the two names: %i', (stopCount) => {
    const { container } = renderWithProviders(
      <RouteLine from="Hue Airport" to="Hoi An" stopCount={stopCount} />,
    );

    const [from, track, to, ...rest] = Array.from(line(container).children);
    expect(from).toHaveTextContent('Hue Airport');
    expect(track?.children).toHaveLength(stopCount);
    expect(track).toHaveTextContent('');
    expect(to).toHaveTextContent('Hoi An');
    expect(rest).toEqual([]);
  });

  it.each([
    [8, false],
    [9, true],
  ])('has small dots from 9 stops, which 20 of fit on a phone: %i stops', (stopCount, small) => {
    const { container } = renderWithProviders(
      <RouteLine from="Hue" to="Hoi An" stopCount={stopCount} />,
    );

    expect(/dense/i.test(line(container).children[1]?.className ?? '')).toBe(small);
  });

  it('AC7 is hidden from assistive technology, its names too', () => {
    renderWithProviders(<RouteLine from="Hue Airport" to="Hoi An" stopCount={3} />);

    expect(screen.getByText('Hue Airport').closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByText('Hoi An').closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
