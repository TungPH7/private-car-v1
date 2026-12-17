import { useLocale, useTranslations } from 'next-intl';

import { ThemeSwitcher } from '~/components/theme-switcher';
import { defaultLocale, isLocale } from '~/config/i18n';
import { ContactLink } from '~/features/site/components/contact-link';
import { Wordmark } from '~/features/site/components/wordmark';
import { type PopularRoute } from '~/features/site/model/popular-routes';
import { buildCopyrightNotice } from '~/features/site/model/site';
import { getPathname } from '~/i18n/navigation';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';

import styles from './site-footer.module.css';

interface SiteFooterProps {
  /** The brand name of the configuration (AC30). */
  brandName: string;
  /** The channels with a well-formed value, in the order of the design (AC31). */
  contactLinks: readonly ContactLinkModel[];
  /**
   * The routes of the column "Popular routes" (USR-HOME01.16), at most five, in the order of the admin
   * (`selectPopularRoutes`). None, by default: the footer has no column at all (AC14).
   */
  popularRoutes?: readonly PopularRoute[] | undefined;
  /** The year of the copyright line, from the layout. */
  year: number;
}

/**
 * The footer of the web (USR-HOME01): the brand block [14], the chat buttons [15], the column "Popular routes" [16]
 * when a route shows in the language of the page (Epic PCAR-52, AC14, AC15), and a bottom row with the copyright line
 * [19] and the theme switch [20]. The other columns of links [17], [18] and the legal links [21] come with their own
 * items; their places in the grid stay empty, so this column never moves when they come. A server component with no
 * state: every value comes from the layout, which reads the site settings and the routes; the theme switch and the
 * chat buttons, which send the event of a contact (AC36), are its client islands.
 */
export function SiteFooter({ brandName, contactLinks, popularRoutes = [], year }: SiteFooterProps) {
  const t = useTranslations('Footer');
  const activeLocale = useLocale();
  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        {/* USR-HOME01.14: the brand block, the first column. */}
        <div className={styles.brand}>
          <Wordmark brandName={brandName} />
          <p className={styles.description}>{t('description')}</p>
          {/* USR-HOME01.15: no list at all when no channel has a value, so there is never a dead link (AC31). */}
          {contactLinks.length > 0 ? (
            <ul className="ld-chat ld-chat--sm">
              {contactLinks.map((link) => (
                <li key={link.channel}>
                  <ContactLink link={link} location="footer" />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {/* USR-HOME01.16: no column at all, label included, when no route shows in the language (AC14). The label is
            not a heading, so the outline of each page stays the one of its SEO section; the nav takes the same words as
            its aria-label, as written, since a name taken from the label would be its upper case. Each link is the names of the
            two places, "{from} to {to}" in English (SEO section of the SPEC of PCAR-52, USR-HOME01). */}
        {popularRoutes.length > 0 ? (
          <nav className={styles.column} aria-label={t('popularRoutes')}>
            <p className={styles.title} aria-hidden="true">
              {t('popularRoutes')}
            </p>
            <ul className={styles.list}>
              {popularRoutes.map((route) => (
                <li key={route.slug}>
                  <a href={getPathname({ href: `/routes/${route.slug}`, locale })}>
                    {t('popularRoute', { from: route.from, to: route.to })}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
      {/* USR-HOME01.19 and USR-HOME01.20: the copyright line, then the theme switch, at the two ends of the row. */}
      <div className={styles.bottom}>
        <p className={styles.copyright}>{buildCopyrightNotice(brandName, year)}</p>
        <ThemeSwitcher />
      </div>
    </footer>
  );
}
