import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { formatClockTime } from '@/lib/i18n/format-time';
import { useLocale } from '@/lib/i18n/use-locale';
import { STATUS_NOTICE } from '@/stores/ui/ui-slice';
import { useSaveStatus } from '@/stores/ui/use-save-status';
import { useSidebar } from '@/stores/ui/use-sidebar';

import { NAV_DRAWER_ID } from './nav-drawer';
import { GREETING, useGreeting } from './use-greeting';
import { usePageTitle } from './use-page-title';
import { useScrolled } from './use-scrolled';

const GREETING_KEY = {
  [GREETING.morning]: 'shell.greeting.morning',
  [GREETING.afternoon]: 'shell.greeting.afternoon',
  [GREETING.evening]: 'shell.greeting.evening',
} as const;

const NOTICE_KEY = {
  [STATUS_NOTICE.placeDeleted]: 'shell.notice.placeDeleted',
} as const;

interface TopBarProps {
  /** The home of the web of the same environment, or null to hide "View on web". */
  webUrl: string | null;
  /** The name of a page outside the navigation, such as Not found; a page of the navigation is named by its item. */
  title?: string | null | undefined;
}

// The top bar of the admin (ADM-SET01.9–.11, .19, .20). From 761px: the greeting of the hour and, once a page has
// saved, the save status line, or the notice of another step, such as a deleted place. Below 761px: "Open menu" and
// the name of the page instead. "View on web" on the right.
export function TopBar({ webUrl, title }: TopBarProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const greeting = useGreeting();
  const navTitle = usePageTitle();
  const pageTitle = title ?? navTitle;
  const { savedAt, notice } = useSaveStatus();
  const { isOpen: drawerOpen, open: openDrawer } = useSidebar();
  // Once the page has scrolled, the glass of ADM-SET01.22 fades in behind the bar (components.css), so what slides
  // under it does not run into its words (PCAR-100).
  const scrolled = useScrolled();

  return (
    <header className="top" data-scrolled={scrolled ? 'true' : undefined}>
      <div className="top__inner">
        <button
          type="button"
          className="icon-btn icon-btn--flat top__menu"
          aria-label={t('shell.openMenu')}
          aria-expanded={drawerOpen}
          aria-controls={NAV_DRAWER_ID}
          onClick={openDrawer}
        >
          <Icon name="menu" className="icon-btn__icon" />
        </button>
        <span className="top__title">{pageTitle}</span>
        <div className="top__greeting">
          <span className="top__hello">{t(GREETING_KEY[greeting])}</span>
          {/* Always in the page, so a screen reader reads the status the moment a save fills it. */}
          <p className="top__status" role="status">
            {savedAt ? (
              <>
                <span className="status-dot" aria-hidden="true" />
                {t('shell.savedAt', { time: formatClockTime(savedAt, locale) })}
              </>
            ) : null}
            {!savedAt && notice ? (
              <>
                <span className="status-dot" aria-hidden="true" />
                {t(NOTICE_KEY[notice])}
              </>
            ) : null}
          </p>
        </div>
        <div className="top__tools">
          {webUrl ? (
            <a
              className="icon-btn"
              href={webUrl}
              target="_blank"
              rel="noopener"
              aria-label={t('shell.viewOnWeb')}
            >
              <Icon name="externalLink" className="icon-btn__icon" />
            </a>
          ) : null}
        </div>
      </div>
    </header>
  );
}
