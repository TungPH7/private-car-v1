import { type ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useLocation, type UIMatch } from 'react-router';

import { navItemAt } from './shell-nav';

/** The name of the page in view, as its item of the navigation calls it, or null for a page outside it. */
export function usePageTitle(): string | null {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const item = navItemAt(pathname);
  return item ? t(item.labelKey) : null;
}

/**
 * The `handle` of a route whose page is outside the navigation, such as Not found: the title the top bar shows for it
 * on the mobile layout (ADM-ERR01.2).
 */
export interface PageTitleHandle {
  titleKey: ParseKeys;
}

function isPageTitleHandle(handle: unknown): handle is PageTitleHandle {
  return (
    typeof handle === 'object' &&
    handle !== null &&
    'titleKey' in handle &&
    typeof handle.titleKey === 'string'
  );
}

/** The title key of the deepest matched route that gives one, or undefined. */
export function titleKeyOf(matches: readonly UIMatch[]): ParseKeys | undefined {
  const handles = matches.map((match) => match.handle).filter(isPageTitleHandle);
  return handles.at(-1)?.titleKey;
}
