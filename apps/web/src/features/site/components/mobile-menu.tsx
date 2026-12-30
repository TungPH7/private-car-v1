'use client';

import { useId } from 'react';

import { useTranslations } from 'next-intl';

import { LanguageList } from '~/components/language-list';
import { ThemeSwitcher } from '~/components/theme-switcher';
import { ChatIcon } from '~/components/icon';
import { ChatOpener } from '~/features/site/components/chat-opener';
import { MainNav } from '~/features/site/components/main-nav';
import { Wordmark } from '~/features/site/components/wordmark';
import { type RouteSlugMap } from '~/lib/routes/route-slug-map';

import styles from './mobile-menu.module.css';
import { useMobileMenu } from './use-mobile-menu';

interface MobileMenuProps {
  /** The brand name of the configuration (AC30). */
  brandName: string;
  /** Whether a contact channel shows, so "Chat with us" has an app to offer (AC12 of PCAR-152). */
  hasChat?: boolean;
  /** The slugs of the routes of the page's language in the other languages, for the rows on a route page (AC28). */
  routeSlugs?: RouteSlugMap | undefined;
  /** The slugs of the tours in the other languages, for the rows on the page of a tour (AC8 of PCAR-104). */
  tourSlugs?: RouteSlugMap | undefined;
}

/**
 * The menu button of the header and its mobile menu (USR-HOME01.7), under 900px only. The menu is a modal panel of
 * thick glass: the wordmark and "Close menu", the main menu (USR-HOME01.30), the six languages, the theme switch, then
 * "Chat with us" across the panel (AC3). The main menu holds the items that have a page, "Routes" (AC15 of
 * PCAR-52), "Day trips" (AC3 of PCAR-104), "Cars" and "Drivers" (AC9 of PCAR-154), and no other (AC6 of PCAR-8). The
 * panel is in the HTML of the server, closed, like the language list.
 */
export function MobileMenu({ brandName, hasChat = false, routeSlugs, tourSlugs }: MobileMenuProps) {
  const t = useTranslations('Header');
  const tLanguage = useTranslations('LanguageSwitcher');
  const tTheme = useTranslations('Theme');
  const languageLabelId = useId();
  const {
    open,
    search,
    dialogId,
    openerRef,
    dialogRef,
    closeRef,
    openMenu,
    closeMenu,
    leaveMenu,
    onClose,
    onKeyDown,
  } = useMobileMenu();

  return (
    <>
      <button
        ref={openerRef}
        type="button"
        className={`ld-iconbtn ld-iconbtn--ghost ${styles.opener}`}
        aria-label={t('openMenu')}
        aria-expanded={open}
        aria-controls={dialogId}
        onClick={openMenu}
      >
        <MenuIcon />
      </button>
      <dialog
        ref={dialogRef}
        id={dialogId}
        className={`ld-glass-thick ${styles.panel}`}
        aria-label={t('menu')}
        aria-modal="true"
        onClose={onClose}
        onKeyDown={onKeyDown}
      >
        <div className={styles.top}>
          <Wordmark brandName={brandName} />
          <button
            ref={closeRef}
            type="button"
            className="ld-iconbtn ld-iconbtn--ghost"
            aria-label={t('closeMenu')}
            onClick={closeMenu}
          >
            <CloseIcon />
          </button>
        </div>
        {/* USR-HOME01.30: the rows of the main menu, before "Language". */}
        <MainNav variant="menu" />
        <p id={languageLabelId} className={styles.label}>
          {tLanguage('label')}
        </p>
        <LanguageList
          search={search}
          routeSlugs={routeSlugs}
          tourSlugs={tourSlugs}
          className={`ld-menu ${styles.languages}`}
          labelledBy={languageLabelId}
        />
        <p className={styles.label}>{tTheme('label')}</p>
        <div className={styles.theme}>
          <ThemeSwitcher />
        </div>
        {/* The menu closes first, then the app chooser opens; closed, it gives the focus back to "Open menu" (AC12, AC13
            of PCAR-152). No button at all when no channel shows. */}
        {hasChat ? (
          <ChatOpener
            location="mobile_menu"
            className={`ld-btn ld-btn--primary ld-btn--lg ld-btn--block ${styles.chat}`}
            onBeforeOpen={leaveMenu}
          >
            <ChatIcon />
            {t('chat')}
          </ChatOpener>
        ) : null}
      </dialog>
    </>
  );
}

function MenuIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
