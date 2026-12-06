import { type ParseKeys } from 'i18next';

import { type IconName } from '@/components/icon/icon';
import { paths } from '@/config/paths';

// The navigation of the sidebar (ADM-SET01.5, ADM-SET01.6): a group per area, an item per page that exists. A group
// with no item is not shown at all, label included, so Content stays hidden until its first page (AC10). A new page
// of the admin adds its item here.

type TranslationKey = ParseKeys;

export interface ShellNavItem {
  id: string;
  to: string;
  labelKey: TranslationKey;
  icon: IconName;
}

export interface ShellNavGroup {
  id: string;
  labelKey: TranslationKey;
  items: readonly ShellNavItem[];
}

export const SHELL_NAV: readonly ShellNavGroup[] = [
  { id: 'content', labelKey: 'shell.groups.content', items: [] },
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
    ],
  },
];

export function visibleNavGroups(groups: readonly ShellNavGroup[] = SHELL_NAV): ShellNavGroup[] {
  return groups.filter((group) => group.items.length > 0);
}

const TRAILING_SLASHES = /\/+$/;

/** The item of the page at `pathname`, or undefined for a page outside the navigation, such as sign-in. */
export function navItemAt(
  pathname: string,
  groups: readonly ShellNavGroup[] = SHELL_NAV,
): ShellNavItem | undefined {
  const path = pathname.replace(TRAILING_SLASHES, '') || '/';
  return groups.flatMap((group) => group.items).find((item) => item.to === path);
}
