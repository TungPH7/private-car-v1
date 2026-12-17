import { type ReactNode, useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { paths } from '@/config/paths';

import { DarkModeSwitch } from './dark-mode-switch';
import { navMatch, type ShellNavGroup, visibleNavGroups } from './shell-nav';

interface SidebarProps {
  /** The brand of the wordmark, from the site settings of the api. */
  brandName: string;
  /** The account block of the foot, or nothing when no one is signed in. */
  account: ReactNode;
  /** Whether the account signed in holds a permission of a module: an item of a page behind one shows only then. */
  hasModule: (module: string) => boolean;
  /** An extra class, such as the one that lays the sidebar out in the mobile drawer. */
  className?: string;
}

// ADM-SET01.1: the glass sidebar of the admin. The wordmark (.2), the groups of the navigation that have a page (.5,
// .6), and at its foot the dark mode switch (.7) and the account block (.8). The design system lays it out: full from
// 1280px, a rail of icons at 761–1279px, and hidden below 761px, where the drawer (.19) shows it.
export function Sidebar({ brandName, account, hasModule, className }: SidebarProps) {
  const { t } = useTranslation();

  return (
    <aside className={className ? `side ${className}` : 'side'} aria-label={t('shell.navigation')}>
      <div className="side__head">
        <Link className="side__brand" to={paths.home.getHref()}>
          <span className="side__brand-name">{brandName}</span>
          <span className="side__brand-tagline">{t('shell.brandTagline')}</span>
        </Link>
      </div>
      <nav className="side__nav">
        {visibleNavGroups(hasModule).map((group) => (
          <NavGroup key={group.id} group={group} />
        ))}
      </nav>
      <div className="side__foot">
        <DarkModeSwitch />
        {account}
      </div>
    </aside>
  );
}

function NavGroup({ group }: { group: ShellNavGroup }) {
  const { t } = useTranslation();
  // The sidebar renders twice, in the page and in the drawer: the id of the label must be unique to each.
  const labelId = useId();
  const { pathname } = useLocation();

  return (
    <div className="nav-group" role="group" aria-labelledby={labelId}>
      <span id={labelId} className="nav-label">
        {t(group.labelKey)}
      </span>
      {group.items.map((item) => (
        // NavLink sets aria-current on the item of the page in view, which .nav-item paints: "page" on its own page,
        // "true" on a child page, such as the form of a place under Places (ADM-ROUT01.1).
        <NavLink
          key={item.id}
          className="nav-item"
          to={item.to}
          aria-current={navMatch(pathname, item.to) === 'child' ? 'true' : 'page'}
        >
          <Icon name={item.icon} className="nav-item__icon" />
          <span className="nav-item__text">{t(item.labelKey)}</span>
        </NavLink>
      ))}
    </div>
  );
}
