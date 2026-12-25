import { describe, expect, it } from 'vitest';

import { VndText } from '~/features/routes/components/vnd-text';
import { renderWithProviders, screen } from '~/testing/render';

// Epic PCAR-140 (PCAR-151): the one component that puts "VND" to a number, for a price whose two parts have styles of
// their own (NFR9): `VndLines`, and the price cards of a route page.

describe('<VndText />', () => {
  it('writes the number, a no-break space and "VND", so it reads as one price', () => {
    const { container } = renderWithProviders(
      <p>
        <VndText amount="1,300,000" unit="VND" />
      </p>,
    );

    expect(container.querySelector('p')?.textContent).toBe('1,300,000\u00a0VND');
  });

  it('gives each part the class of its caller', () => {
    renderWithProviders(
      <p>
        <VndText amount="1.300.000" unit="VND" amountClassName="amount" unitClassName="unit" />
      </p>,
    );

    expect(screen.getByText('1.300.000')).toHaveClass('amount');
    expect(screen.getByText('VND')).toHaveClass('unit');
  });
});
