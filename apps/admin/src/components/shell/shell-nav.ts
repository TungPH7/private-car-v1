import { type ParseKeys } from 'i18next';

import { type IconName } from '@/components/icon/icon';
import { paths } from '@/config/paths';

// The navigation of the sidebar (ADM-SET01.5, ADM-SET01.6): a group per area, an item per page that exists. An item of a
// page behind a module of permissions shows only to an account with a permission of that module, as RequireModule guards
// the page. A group with no item left is not shown at all, label included, so Content stays hidden until its first page
// (AC10). A new page of the admin adds its item here.

type TranslationKey = ParseKeys;

export interface ShellNavItem {
  id: string;
  to: string;
  labelKey: TranslationKey;
  icon: IconName;
  /** The module of permissions the page needs, as its RequireModule in src/app/routes.tsx; none for every account. */
  module?: string;
}

export interface ShellNavGroup {
  id: string;
  labelKey: TranslationKey;
  items: readonly ShellNavItem[];
}

export const SHELL_NAV: readonly ShellNavGroup[] = [
  {
    id: 'content',
    labelKey: 'shell.groups.content',
    // ADM-ROUT01.1: Routes first, Places right under it (AC38 of PCAR-52), then Day trips and Hourly car hire (AC14 and
    // AC19 of PCAR-104), then Fleet (AC12 of PCAR-154) and Information pages (AC18 of PCAR-152).
    items: [
      {
        id: 'routes',
        to: paths.routes.getHref(),
        labelKey: 'nav.routes',
        icon: 'route',
        module: 'route',
      },
      {
        id: 'places',
        to: paths.places.getHref(),
        labelKey: 'nav.places',
        icon: 'mapPin',
        module: 'place',
      },
      {
        id: 'day-trips',
        to: paths.dayTrips.getHref(),
        labelKey: 'nav.dayTrips',
        icon: 'compass',
        module: 'tour',
      },
      {
        id: 'hourly-car-hire',
        to: paths.hourlyCarHire.getHref(),
        labelKey: 'nav.hourlyCarHire',
        icon: 'clock',
        module: 'hourly-hire',
      },
      {
        id: 'fleet',
        to: paths.fleet.getHref(),
        labelKey: 'nav.fleet',
        icon: 'car',
        module: 'fleet',
      },
      {
        id: 'info-pages',
        to: paths.infoPages.getHref(),
        labelKey: 'nav.infoPages',
        icon: 'fileText',
        module: 'info-page',
      },
    ],
  },
  {
    id: 'settings',
    labelKey: 'shell.groups.settings',
    items: [
      {
        id: 'holiday-theme',
        to: paths.holidayTheme.getHref(),
        labelKey: 'nav.holidayTheme',
        icon: 'sparkles',
      },
      // ADM-ROUT01.1 (AC38): Exchange rate right under Holiday theme.
      {
        id: 'exchange-rate',
        to: paths.exchangeRate.getHref(),
        labelKey: 'nav.exchangeRate',
        icon: 'banknote',
        module: 'exchange-rate',
      },
      // AC26 of PCAR-152 (ADM-SET04).
      {
        id: 'brand',
        to: paths.brand.getHref(),
        labelKey: 'nav.brand',
        icon: 'palette',
        module: 'site-settings',
      },
      // ADM-SET03 (AC22 of PCAR-152).
      {
        id: 'contact-channels',
        to: paths.contactChannels.getHref(),
        labelKey: 'nav.contactChannels',
        icon: 'messageCircle',
        module: 'site-settings',
      },
    ],
  },
];

/** The groups and items the account may open: `hasModule` tells whether it holds a permission of a module. */
export function visibleNavGroups(
  hasModule: (module: string) => boolean,
  groups: readonly ShellNavGroup[] = SHELL_NAV,
): ShellNavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.module === undefined || hasModule(item.module)),
    }))
    .filter((group) => group.items.length > 0);
}

const TRAILING_SLASHES = /\/+$/;

/** Whether `pathname` is the page of `to` (`page`), one of its child pages (`child`), such as /places/new, or neither. */
export function navMatch(pathname: string, to: string): 'page' | 'child' | null {
  const path = pathname.replace(TRAILING_SLASHES, '') || '/';
  if (path === to) return 'page';
  return path.startsWith(`${to}/`) ? 'child' : null;
}

/**
 * The item of the page at `pathname`, or of its parent for a child page (ADM-ROUT01.1: the form of a place belongs to
 * Places), or undefined for a page outside the navigation, such as sign-in.
 */
export function navItemAt(
  pathname: string,
  groups: readonly ShellNavGroup[] = SHELL_NAV,
): ShellNavItem | undefined {
  const items = groups.flatMap((group) => group.items);
  return (
    items.find((item) => navMatch(pathname, item.to) === 'page') ??
    items.find((item) => navMatch(pathname, item.to) === 'child')
  );
}
