import { type SVGProps } from 'react';

// The icons of Epic PCAR-52 (Design System section of docs/specs/PCAR-52/design.md): the message bar of the home page
// (USR-HOME01.22–.29), the route list (USR-ROUT01) and the route page (USR-ROUT02); one person comes from Epic PCAR-140.
// Outline icons on a 24 grid, stroked with currentColor and hidden from assistive technology, as every icon of the
// design system; the ld-* class around them sets their size. Each icon is its own export, so a client component bundles only the icons it draws.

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

/**
 * A route between two places: the empty state of the route list (USR-ROUT01.12), and the distance on the card of another
 * route (USR-ROUT02.18 of PCAR-140).
 */
export function RouteIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="route" {...props}>
      <circle cx="6" cy="19" r="2" />
      <circle cx="18" cy="5" r="2" />
      <path d="M8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16" />
    </svg>
  );
}

/** The time of a route (USR-ROUT02.6, .18), and how long the driver waits (USR-ROUT02.15). */
export function ClockIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="clock" {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

/** The distance of a route (USR-ROUT02.6). */
export function RulerIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="ruler" {...props}>
      <path d="m3.5 16.5 13-13 4 4-13 13z" />
      <path d="m7.5 12.5 2 2M10.5 9.5l2 2M13.5 6.5l2 2" />
    </svg>
  );
}

/** Passengers: the field of the message bar (USR-HOME01.28) and the seats of a price card (USR-ROUT02.10). */
export function UsersIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="users" {...props}>
      <circle cx="9" cy="8.5" r="3.3" />
      <path d="M3.5 19.5c.7-3.3 2.9-5 5.5-5s4.8 1.7 5.5 5M15.8 5.6a3.1 3.1 0 0 1 0 5.8M17.6 14.8c1.6.6 2.6 2.1 2.9 4.7" />
    </svg>
  );
}

/** One person: the seats of a price card and "Fits up to …" on the route page (USR-ROUT02.10, .11 of PCAR-140). */
export function UserIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="user" {...props}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

/** Airport pickup: the badge of a route card (USR-ROUT01.8) and the steps of the route page (USR-ROUT02.15). */
export function PlaneIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="plane" {...props}>
      <path d="M20.2 3.8c-.9-.9-2.3-.8-3.2.1l-3.6 3.6-8.2-2.1L3.6 7l6.6 3.9-3 3-2.7-.4-1.2 1.2 3 1.6 1.6 3 1.2-1.2-.4-2.7 3-3 3.9 6.6 1.6-1.6-2.1-8.2 3.6-3.6c.9-.9 1-2.3.1-3.2z" />
    </svg>
  );
}

/** Included in the price (USR-ROUT02.13). */
export function CheckIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="check" {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

/** Not included in the price (USR-ROUT02.14). */
export function XIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="x" {...props}>
      <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
    </svg>
  );
}

/** Back to all routes (USR-ROUT02.3). */
export function ArrowLeftIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="arrow-left" {...props}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

/** The return trip (USR-ROUT02.17) and the links of the mobile menu (USR-HOME01.30). */
export function ArrowRightIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="arrow-right" {...props}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/** Swap From and To (USR-HOME01.24). */
export function SwapIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="swap" {...props}>
      <path d="M4 8.5h15M15.5 5 19 8.5 15.5 12M20 15.5H5M8.5 12 5 15.5 8.5 19" />
    </svg>
  );
}

/** Fewer passengers (USR-HOME01.28). */
export function MinusIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="minus" {...props}>
      <path d="M5.5 12h13" />
    </svg>
  );
}

/** More passengers (USR-HOME01.28). */
export function PlusIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="plus" {...props}>
      <path d="M12 5.5v13M5.5 12h13" />
    </svg>
  );
}

/** A car: the price cards (USR-ROUT02.10, .11) and the car on the timeline and the call to action (USR-ROUT02.16). */
export function CarIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="car" {...props}>
      <path d="M4.5 16.5V12l1.9-4.4a1.8 1.8 0 0 1 1.7-1.1h7.8a1.8 1.8 0 0 1 1.7 1.1l1.9 4.4v4.5z" />
      <path d="M4.5 12h15M6.5 16.5v2M17.5 16.5v2M8 14.3h1M15 14.3h1" />
    </svg>
  );
}

/** The pickup time of the message bar (USR-HOME01.26). */
export function CalendarIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="calendar" {...props}>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.6" />
      <path d="M8 3.5v4M16 3.5v4M4 10.5h16" />
    </svg>
  );
}

/** The field To of the message bar (USR-HOME01.25). */
export function FlagIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="flag" {...props}>
      <path d="M5.5 21V4M5.5 4.5H17l-2.2 4 2.2 4H5.5" />
    </svg>
  );
}

/** An error, with its text, never by colour alone: the pickup time that has passed (USR-HOME01.27). */
export function AlertIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="alert" {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V13M12 16.5v.01" />
    </svg>
  );
}

/**
 * A place: the chip of the hero of the home page (USR-HOME01.9), the field From of the message bar (USR-HOME01.23), and
 * the first step of the airport pickup of a route page, where the driver waits (USR-ROUT02.15). Out of the 16 icons of
 * the design, which names it as the pin of the chip of the hero.
 */
export function PinIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="pin" {...props}>
      <path d="M12 21s-6.5-5.6-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" />
      <circle cx="12" cy="9.8" r="2.3" />
    </svg>
  );
}

/**
 * A chat bubble: "Chat with us" (USR-HOME01.6), the chat buttons of the footer, and the button of the message bar
 * (USR-HOME01.29). One place, so the official logos of the chat apps of Epic 8 replace it once.
 */
export function ChatIcon(props: IconProps) {
  return (
    <svg {...STROKE} data-icon="chat" {...props}>
      <path d="M20 11.5a8 8 0 0 1-11.8 7l-4.2 1.3 1.3-4A8 8 0 1 1 20 11.5z" />
    </svg>
  );
}

/** Every icon by its name in design.md, for the catalogue of docs/design-system/web.md and its tests. */
export const ICONS = {
  route: RouteIcon,
  clock: ClockIcon,
  ruler: RulerIcon,
  users: UsersIcon,
  plane: PlaneIcon,
  check: CheckIcon,
  x: XIcon,
  'arrow-left': ArrowLeftIcon,
  'arrow-right': ArrowRightIcon,
  swap: SwapIcon,
  minus: MinusIcon,
  plus: PlusIcon,
  car: CarIcon,
  calendar: CalendarIcon,
  flag: FlagIcon,
  alert: AlertIcon,
  pin: PinIcon,
  chat: ChatIcon,
  user: UserIcon,
} as const;

export type IconName = keyof typeof ICONS;

export const ICON_NAMES = Object.keys(ICONS) as IconName[];
