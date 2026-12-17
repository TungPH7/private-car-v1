/**
 * The main menu of the web (USR-HOME01.3 in the bar from 900px, USR-HOME01.30 in the mobile menu). It shows an item
 * only once its page exists (AC6 of PCAR-8): in Epic PCAR-52, "Routes", linked to the route list (AC15). Day trips,
 * Fleet, Reviews and Travel guide come with their own Epics.
 */
export interface MainMenuItem {
  /** The key of its text in the `Header` messages. */
  readonly key: 'routes';
  /** The path of its page, without the language prefix. */
  readonly pathname: string;
}

export const MAIN_MENU_ITEMS: readonly MainMenuItem[] = [{ key: 'routes', pathname: '/routes' }];

/**
 * Whether the page at `pathname` (without the language prefix, as the `usePathname` of next-intl gives it) belongs to
 * the item at `itemPathname`: the page of the item itself and every page under it, such as the page of a route under
 * the route list (AC15).
 */
export function isCurrentMenuItem(pathname: string, itemPathname: string): boolean {
  return pathname === itemPathname || pathname.startsWith(`${itemPathname}/`);
}
