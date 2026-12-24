import { describe, expect, it } from 'vitest';

import { VndLines } from '~/features/routes/components/vnd-lines';
import { renderWithProviders, screen } from '~/testing/render';

// Epic PCAR-140 (PCAR-141): a price with "VND" on a line of its own, for the cards of routes, day trips and hourly
// packages (section "Một cách ghi giá" of docs/specs/PCAR-140/plan.md; NFR9).

describe('<VndLines />', () => {
  it('holds the number and "VND" in one dd, with a no-break space between them, so it reads as one price', () => {
    renderWithProviders(
      <dl>
        <dt>4 seats</dt>
        <VndLines amount="1,300,000" unit="VND" />
      </dl>,
    );

    const price = screen.getByRole('definition');
    expect(price).toHaveClass('ld-vnd');
    expect(price.textContent).toBe('1,300,000\u00a0VND');
  });

  it('marks the number and the unit, whose size and line routes.css sets', () => {
    renderWithProviders(
      <dl>
        <dt>4 chỗ</dt>
        <VndLines amount="1.300.000" unit="VND" />
      </dl>,
    );

    expect(screen.getByText('1.300.000')).toHaveClass('ld-vnd__amount');
    expect(screen.getByText('VND')).toHaveClass('ld-vnd__unit');
  });
});
