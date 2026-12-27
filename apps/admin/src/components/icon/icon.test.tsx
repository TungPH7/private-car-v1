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

// The icons of the new pages of PCAR-52 (design.md, Design System, app admin): the sidebar items "Tuyến xe",
// "Địa điểm" and "Tỷ giá", the add, move and remove buttons, the back link, the airport and the image upload.
describe('Icon of PCAR-52', () => {
  it.each([
    'route',
    'mapPin',
    'banknote',
    'plus',
    'arrowUp',
    'arrowDown',
    'arrowLeft',
    'x',
    'plane',
    'image',
  ] as const)('draws %s on the same 24px stroke grid', (name) => {
    const { container } = render(<Icon name={name} />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg?.querySelectorAll('path').length).toBeGreaterThan(0);
  });
});

// The icons of the new pages of PCAR-104 (design.md, Design System, app admin): the sidebar items "Tour trong ngày"
// (compass) and "Thuê theo giờ" (clock); clock also draws the state with no package yet (ADM-TRIP03).
describe('Icon of PCAR-104', () => {
  it.each(['compass', 'clock'] as const)('draws %s on the same 24px stroke grid', (name) => {
    const { container } = render(<Icon name={name} />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg?.querySelectorAll('path').length).toBeGreaterThan(1);
  });

  it('draws compass and clock as two different shapes', () => {
    const paths = (name: 'compass' | 'clock') =>
      [...render(<Icon name={name} />).container.querySelectorAll('path')].map((path) =>
        path.getAttribute('d'),
      );

    expect(paths('compass')).not.toEqual(paths('clock'));
  });
});

// The icons of the new pages of PCAR-152 (design.md, Design System, app admin): the sidebar items "Trang thông tin"
// (fileText), "Kênh liên hệ" (messageCircle) and "Thương hiệu" (palette), the lists and the link of the Markdown
// toolbar (ADM-INFO02), "Sửa" (pencil, ADM-INFO01.4), "Xóa câu hỏi" (trash, ADM-INFO03.5) and the phone call (phone,
// ADM-SET03.2).
describe('Icon of PCAR-152', () => {
  it.each([
    'fileText',
    'palette',
    'messageCircle',
    'list',
    'listOrdered',
    'link',
    'pencil',
    'trash',
    'phone',
  ] as const)('draws %s on the same 24px stroke grid', (name) => {
    const { container } = render(<Icon name={name} />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg?.querySelectorAll('path').length).toBeGreaterThan(0);
  });
});

// The icons of the new pages of PCAR-154 (design.md, Design System, app admin): the sidebar item "Đội xe" (car), the
// Edit buttons (pencil), Choose image (upload) and a driver with no photo yet (user).
describe('Icon of PCAR-154', () => {
  it.each(['car', 'pencil', 'upload', 'user'] as const)(
    'draws %s on the same 24px stroke grid',
    (name) => {
      const { container } = render(<Icon name={name} />);
      const svg = container.querySelector('svg');

      expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
      expect(svg).toHaveAttribute('stroke', 'currentColor');
      expect(svg?.querySelectorAll('path').length).toBeGreaterThan(1);
    },
  );
});
