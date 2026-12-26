'use client';

import { type ReactNode } from 'react';

import { useLocale } from 'next-intl';

import { defaultLocale, isLocale } from '~/config/i18n';
import { getPathname, usePathname } from '~/i18n/navigation';

interface CurrentPageLinkProps {
  /** The path of the page, without the language prefix. */
  pathname: string;
  children: ReactNode;
}

/**
 * A plain link to a page of the web in the language of this one, with `aria-current="page"` on that page itself
 * (USR-HOME01.18 of PCAR-152). A client component for `usePathname`, as the main menu: the layout, which draws the
 * footer, does not know the path. The link is in the HTML of the server.
 */
export function CurrentPageLink({ pathname, children }: CurrentPageLinkProps) {
  const activeLocale = useLocale();
  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
  return (
    <a
      href={getPathname({ href: pathname, locale })}
      aria-current={usePathname() === pathname ? 'page' : undefined}
    >
      {children}
    </a>
  );
}
