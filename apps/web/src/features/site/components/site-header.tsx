import { useTranslations } from 'next-intl';

import { LanguageSwitcher } from '~/components/language-switcher';
import { ThemeToggle } from '~/components/theme-toggle';
import { ChatIcon } from '~/components/icon';
import { ChatOpener } from '~/features/site/components/chat-opener';
import { MainNav } from '~/features/site/components/main-nav';
import { MobileMenu } from '~/features/site/components/mobile-menu';
import { Wordmark } from '~/features/site/components/wordmark';
import { type RouteSlugMap } from '~/lib/routes/route-slug-map';

import styles from './site-header.module.css';

interface SiteHeaderProps {
  /** The brand name of the configuration (AC30). */
  brandName: string;
  /** Whether a contact channel shows, so "Chat with us" has an app to offer (AC12 of PCAR-152). */
  hasChat?: boolean;
  /**
   * The slugs of the routes of the page's language in the other languages, which the language switcher and the mobile
   * menu link to from the page of a route (AC28).
   */
  routeSlugs?: RouteSlugMap | undefined;
  /** The slugs of the tours in the other languages, for both on the page of a tour (AC8 of PCAR-104). */
  tourSlugs?: RouteSlugMap | undefined;
}

/**
 * The header of the web (USR-HOME01.1): the wordmark [2], the main menu [3] from 900px, the theme button [4], the
 * language switcher [5], "Chat with us" [6] and, under 900px, the menu button [7] with its mobile menu, on a pill of glass at the top of the page that
 * does not stick when the page scrolls (NFR7). A server component, so the bar is in the HTML of the server (NFR4); the
 * theme button, the language switcher, "Chat with us", the main menu and the mobile menu are its client islands. The main
 * menu holds the items that have a page, "Routes" (AC15 of PCAR-52), "Day trips" (AC3 of PCAR-104), "Cars" and
 * "Drivers" (AC9 of PCAR-154), and no other (AC6 of PCAR-8).
 */
export function SiteHeader({ brandName, hasChat = false, routeSlugs, tourSlugs }: SiteHeaderProps) {
  const t = useTranslations('Header');

  return (
    <div className={styles.bar}>
      <header className={`ld-glass ${styles.header}`}>
        <Wordmark brandName={brandName} />
        {/* USR-HOME01.3: from 900px only, in the middle of the bar; under it, the same items in the mobile menu. */}
        <MainNav variant="bar" />
        <div className={styles.end}>
          {/* USR-HOME01.4: from 900px only; under it, the theme switch of the footer and the mobile menu. */}
          <ThemeToggle className={styles.theme} />
          <LanguageSwitcher routeSlugs={routeSlugs} tourSlugs={tourSlugs} />
          {/* USR-HOME01.6: opens the app chooser; no button at all when no channel shows (AC12 of PCAR-152). Under
              1200px it keeps its icon only, so the four items of the main menu fit on one line (AC9 of PCAR-154), and its
              aria-label gives it the same name. */}
          {hasChat ? (
            <ChatOpener
              location="header"
              className={`ld-btn ld-btn--primary ld-btn--sm ${styles.chat}`}
              ariaLabel={t('chat')}
            >
              <ChatIcon />
              <span className={styles.chatText}>{t('chat')}</span>
            </ChatOpener>
          ) : null}
          {/* USR-HOME01.7: under 900px only, at the end of the bar (AC3). */}
          <MobileMenu
            brandName={brandName}
            hasChat={hasChat}
            routeSlugs={routeSlugs}
            tourSlugs={tourSlugs}
          />
        </div>
      </header>
    </div>
  );
}
