import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ICON_NAMES, ICONS } from './icon';

// The icons of Epic PCAR-52 (PCAR-53): 15 of the 16 icons of the Design System section of docs/specs/PCAR-52/design.md,
// for the message bar of the home page (USR-HOME01.22–.29), the route list (USR-ROUT01) and the route page (USR-ROUT02);
// the ruler is gone, as the route page writes the distance with the route icon (PCAR-151). Then the pin of the chip of
// the hero, shared by the first step of the airport pickup (PCAR-70) and the field From of the message bar; the chat
// bubble of "Chat with us", which the button of the message bar shares (PCAR-76); and one person, for the seats of a car
// on the route page (PCAR-141). Then the ten of Epic PCAR-152 (PCAR-155), for the app chooser (USR-BOOK01) and the
// information pages (USR-INFO01–05), and the nine of Epic PCAR-154 (PCAR-177), for the page of the cars (USR-FLT01) and
// the page of the drivers (USR-FLT02).
describe('icon.tsx', () => {
  it('has the icons of the designs in use, by name', () => {
    expect(ICON_NAMES).toEqual([
      'route',
      'clock',
      'users',
      'plane',
      'check',
      'x',
      'arrow-left',
      'arrow-right',
      'swap',
      'minus',
      'plus',
      'car',
      'calendar',
      'flag',
      'alert',
      'pin',
      'chat',
      'user',
      'copy',
      'qr',
      'external-link',
      'chevron-down',
      'phone',
      'mail',
      'tag',
      'sign',
      'wallet',
      'briefcase',
      'suitcase',
      'bag',
      'snowflake',
      'bottle',
      'plug',
      'wifi',
      'child',
      'steering-wheel',
      'globe',
    ]);
  });

  it.each(ICON_NAMES)(
    'draws %s as an outline on the 24 grid, stroked in currentColor and hidden from assistive technology',
    (name) => {
      const Icon = ICONS[name];
      const { container } = render(<Icon />);
      const svg = container.querySelector('svg');

      expect(svg).toHaveAttribute('data-icon', name);
      expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
      expect(svg).toHaveAttribute('fill', 'none');
      expect(svg).toHaveAttribute('stroke', 'currentColor');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg?.children.length).toBeGreaterThan(0);
    },
  );

  it('passes its props to the svg, such as the class that sets its size', () => {
    const Icon = ICONS.swap;
    const { container } = render(<Icon className="size" focusable="false" />);

    expect(container.querySelector('svg')).toHaveClass('size');
    expect(container.querySelector('svg')).toHaveAttribute('focusable', 'false');
  });
});
