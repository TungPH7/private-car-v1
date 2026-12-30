import { useLocale, useTranslations } from 'next-intl';

import { ThemeSwitcher } from '~/components/theme-switcher';
import { defaultLocale, isLocale } from '~/config/i18n';
import { ContactLink } from '~/features/site/components/contact-link';
import { CurrentPageLink } from '~/features/site/components/current-page-link';
import { Wordmark } from '~/features/site/components/wordmark';
import { HELP_LINKS, LEGAL_LINKS } from '~/features/site/model/help-links';
import { type PopularDayTrip } from '~/features/site/model/popular-day-trips';
import { type PopularRoute } from '~/features/site/model/popular-routes';
import { buildCopyrightNotice } from '~/features/site/model/site';
import { getPathname } from '~/i18n/navigation';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';
import { tourHref } from '~/lib/tours/tour-href';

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
  /**
   * The tours of the column "Popular day trips" (USR-HOME01.31), at most five, in the order of the admin
   * (`selectPopularDayTrips`). None, by default: the footer has no column at all (AC2 of PCAR-104).
   */
  popularDayTrips?: readonly PopularDayTrip[] | undefined;
  /** The year of the copyright line, from the layout. */
  year: number;
}

/**
 * The footer of the web (USR-HOME01): the brand block [14], the chat buttons [15], the column "Popular routes" [16]
 * when a route shows in the language of the page (Epic PCAR-52, AC14, AC15), the column "Popular day trips" [31] when a
 * tour does (Epic PCAR-104, AC2, AC3), the column "Help" [18] (Epic PCAR-152, AC4; with the cars and the drivers of
 * Epic PCAR-154, AC9), and a bottom row with the copyright line [19], the theme switch [20] and the legal links [21]
 * (AC4). Each column has a place of its own in the grid, empty without it, so no column ever moves when another one comes or goes. A server component with no state: every value
 * comes from the layout, which reads the site settings, the routes and the tours; the theme switch, the chat buttons,
 * which send the event of a contact (AC36), and the links that mark the page in view are its client islands.
 */
export function SiteFooter({
  brandName,
  contactLinks,
  popularRoutes = [],
  popularDayTrips = [],
  year,
}: SiteFooterProps) {
  const t = useTranslations('Footer');
  const tPages = useTranslations('InfoPages.name');
  const tMenu = useTranslations('Header');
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
        {/* USR-HOME01.16: each link is the names of the two places, "{from} to {to}" in English (SEO section of the SPEC
            of PCAR-52, USR-HOME01). */}
        <LinkColumn
          className={styles.popularRoutes}
          label={t('popularRoutes')}
          links={popularRoutes.map((route) => ({
            href: getPathname({ href: `/routes/${route.slug}`, locale }),
            text: t('popularRoute', { from: route.from, to: route.to }),
          }))}
        />
        {/* USR-HOME01.31: each link is the name of the tour (SEO section of the SPEC of PCAR-104, USR-HOME01). */}
        <LinkColumn
          className={styles.popularDayTrips}
          label={t('popularDayTrips')}
          links={popularDayTrips.map((dayTrip) => ({
            href: getPathname({ href: tourHref(dayTrip.slug), locale }),
            text: dayTrip.name,
          }))}
        />
        {/* USR-HOME01.18: only the pages that exist; the cars and the drivers have the words of the main menu. */}
        <LinkColumn
          className={styles.help}
          label={t('help')}
          links={HELP_LINKS.map(({ key, pathname }) => ({
            pathname,
            text: key === 'cars' || key === 'drivers' ? tMenu(key) : tPages(key),
          }))}
        />
      </div>
      {/* USR-HOME01.19, .20 and .21: the copyright line, the theme switch, then the legal links, across the row. */}
      <div className={styles.bottom}>
        <p className={styles.copyright}>{buildCopyrightNotice(brandName, year)}</p>
        <ThemeSwitcher />
        <ul className={styles.legal}>
          {LEGAL_LINKS.map(({ key, pathname }) => (
            <li key={key}>
              <CurrentPageLink pathname={pathname}>{tPages(key)}</CurrentPageLink>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}

type FooterLink =
  | { readonly href: string; readonly text: string }
  /** A link that marks the page in view (USR-HOME01.18): the path of its page, without the language prefix. */
  | { readonly pathname: string; readonly text: string };

interface LinkColumnProps {
  /** The class of the place of the column in the grid. */
  className: string | undefined;
  /** The name of the column, in the language of the page. */
  label: string;
  links: readonly FooterLink[];
}

/**
 * A column of links of the footer: no column at all, label included, with no link (AC14 of PCAR-52, AC2 of PCAR-104).
 * The label is not a heading, so the outline of each page stays the one of its SEO section; the nav takes the same
 * words as its aria-label, as written, since a name taken from the label would be its upper case.
 */
function LinkColumn({ className, label, links }: LinkColumnProps) {
  if (links.length === 0) return null;
  return (
    <nav className={`${styles.column} ${className}`} aria-label={label}>
      <p className={styles.title} aria-hidden="true">
        {label}
      </p>
      <ul className={styles.list}>
        {links.map((link) => {
          const text = <span className={styles.linkText}>{link.text}</span>;
          return 'pathname' in link ? (
            <li key={link.pathname}>
              <CurrentPageLink pathname={link.pathname}>{text}</CurrentPageLink>
            </li>
          ) : (
            <li key={link.href}>
              <a href={link.href}>{text}</a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
