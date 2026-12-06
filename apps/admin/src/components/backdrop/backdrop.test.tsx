import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Backdrop } from './backdrop';

// ADM-SET01.18: the wall and its five glowing orbs, behind every glass surface.
describe('Backdrop', () => {
  it('draws the wall with five orbs', () => {
    const { container } = render(<Backdrop />);
    const wall = container.querySelector('.backdrop');
    expect(wall).not.toBeNull();
    expect(wall?.querySelectorAll('.backdrop__orb')).toHaveLength(5);
  });

  it('is hidden from assistive technology', () => {
    const { container } = render(<Backdrop />);
    expect(container.querySelector('.backdrop')).toHaveAttribute('aria-hidden', 'true');
  });
});
