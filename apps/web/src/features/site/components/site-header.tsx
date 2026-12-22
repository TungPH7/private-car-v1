import { useTranslations } from 'next-intl';

import { LanguageSwitcher } from '~/components/language-switcher';
import { ThemeToggle } from '~/components/theme-toggle';
import { ContactIcon, ContactLink } from '~/features/site/components/contact-link';
import { MainNav } from '~/features/site/components/main-nav';
import { MobileMenu } from '~/features/site/components/mobile-menu';
import { Wordmark } from '~/features/site/components/wordmark';
import { type RouteSlugMap } from '~/lib/routes/route-slug-map';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';

import styles from './site-header.module.css';

interface SiteHeaderProps {
  /** The brand name of the configuration (AC30). */
  brandName: string;
  /** The link of "Chat with us", WhatsApp, when it has a well-formed value (AC4, AC31). */
  chatLink?: ContactLinkModel | undefined;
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
 * menu holds the items that have a page, "Routes" (AC15 of PCAR-52) and "Day trips" (AC3 of PCAR-104), and no
 * other (AC6 of PCAR-8).
 */
export function SiteHeader({ brandName, chatLink, routeSlugs, tourSlugs }: SiteHeaderProps) {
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
          {/* USR-HOME01.6: no button at all when WhatsApp has no value, so there is never a dead link (AC4, AC31).
              Under 900px it keeps its icon only, and its aria-label gives it the same name. */}
          {chatLink ? (
            <ContactLink
              link={chatLink}
              location="header"
              className={`ld-btn ld-btn--primary ld-btn--sm ${styles.chat}`}
              ariaLabel={t('chat')}
            >
              <ContactIcon />
              <span className={styles.chatText}>{t('chat')}</span>
            </ContactLink>
          ) : null}
          {/* USR-HOME01.7: under 900px only, at the end of the bar (AC3). */}
          <MobileMenu
            brandName={brandName}
            chatLink={chatLink}
            routeSlugs={routeSlugs}
            tourSlugs={tourSlugs}
          />
        </div>
      </header>
    </div>
  );
}
