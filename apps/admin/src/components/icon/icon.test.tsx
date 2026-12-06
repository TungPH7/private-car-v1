import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Icon } from './icon';

describe('Icon', () => {
  it('draws a stroke icon hidden from assistive technology', () => {
    const { container } = render(<Icon name="moon" className="nav-item__icon" />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg).toHaveClass('nav-item__icon');
    expect(svg?.querySelectorAll('path').length).toBeGreaterThan(0);
  });
});
