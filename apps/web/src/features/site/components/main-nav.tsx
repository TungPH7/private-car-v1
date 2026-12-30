'use client';

import { useLocale, useTranslations } from 'next-intl';

import { ArrowRightIcon } from '~/components/icon';
import { defaultLocale, isLocale } from '~/config/i18n';
import { isCurrentMenuItem, MAIN_MENU_ITEMS } from '~/features/site/model/main-menu';
import { getPathname, usePathname } from '~/i18n/navigation';

import styles from './main-nav.module.css';

interface MainNavProps {
  /**
   * Where the menu sits: `bar`, the links in the middle of the header from 900px (USR-HOME01.3); `menu`, the rows of the
   * mobile menu under 900px (USR-HOME01.30).
   */
  variant: 'bar' | 'menu';
}

/**
 * The main menu of the web (USR-HOME01.3, USR-HOME01.30): a nav named "Main" in the language of the page, with one link
 * per item that has a page: "Routes" (AC15 of PCAR-52), "Day trips" (AC3 of PCAR-104), "Cars" and "Drivers" (AC9 of
 * PCAR-154). The link of the section the
 * visitor is in, such as the route list or the page of a route, has `aria-current="page"` and the blue-text colour. A
 * client component, for `usePathname`, so the current item stays right after a client navigation; the links are in the HTML of the server. Each link is a
 * plain link, as the wordmark and the rows of the languages: the page loads in full, which also closes the mobile menu.
 */
export function MainNav({ variant }: MainNavProps) {
  const t = useTranslations('Header');
  const activeLocale = useLocale();
  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
  const pathname = usePathname();

  return (
    <nav className={variant === 'bar' ? styles.bar : styles.menu} aria-label={t('mainMenu')}>
      <ul className={styles.list}>
        {MAIN_MENU_ITEMS.map((item) => (
          <li key={item.key}>
            <a
              className={styles.link}
              href={getPathname({ href: item.pathname, locale })}
              aria-current={isCurrentMenuItem(pathname, item) ? 'page' : undefined}
            >
              {t(item.key)}
              {variant === 'menu' ? <ArrowRightIcon className={styles.arrow} /> : null}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
