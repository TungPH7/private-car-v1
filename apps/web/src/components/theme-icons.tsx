import { type SVGProps } from 'react';

// The icons of the theme controls (USR-HOME01.4, USR-HOME01.20 of PCAR-8): outline icons on a 24 grid, stroked with
// currentColor, as every icon of the design system. Their size comes from the ld-* class of the button around them.

type IconProps = SVGProps<SVGSVGElement>;

const STROKE = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

/** The sun: Light, and the header button while the page is dark. */
export function SunIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="sun" {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </svg>
  );
}

/** The moon: Dark, and the header button while the page is light. */
export function MoonIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="moon" {...props}>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
    </svg>
  );
}

/** The screen: Same as device. */
export function DeviceIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="device" {...props}>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M8.5 20h7M12 16.5V20" />
    </svg>
  );
}
