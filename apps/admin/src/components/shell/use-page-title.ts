import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { navItemAt } from './shell-nav';

/** The name of the page in view, as its item of the navigation calls it, or null for a page outside it. */
export function usePageTitle(): string | null {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const item = navItemAt(pathname);
  return item ? t(item.labelKey) : null;
}
