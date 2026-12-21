import { useTranslations } from 'next-intl';

import { RouteIcon } from '~/components/icon';
import { RouteCard, type RouteCardImageLoading } from '~/features/routes/components/route-card';
import { ContactLink } from '~/features/site/components/contact-link';
import { type RouteSummary } from '~/lib/routes/route-schema';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';

import styles from './route-list.module.css';

/**
 * How wide a card shows: a third of the 1200px column from 900px, half of the screen from 600px, the whole screen below
 * (USR-ROUT01.5), so the browser picks the width of each image from the `srcset` of next/image.
 */
export const ROUTE_CARD_SIZES =
  '(min-width: 1200px) 384px, (min-width: 900px) 33vw, (min-width: 600px) 50vw, 100vw';

/**
 * How the image of the card at an index loads (SEO section of the SPEC of PCAR-52, USR-ROUT01, Core Web Vitals): the
 * first one, the LCP of the page, first with `fetchpriority="high"`; the second at once; from the third one on, lazily.
 */
export function imageLoadingAt(index: number): RouteCardImageLoading {
  if (index === 0) return 'priority';
  return index === 1 ? 'eager' : 'lazy';
}

export interface RouteListProps {
  /** The visible routes of the language, in the order of the admin. */
  readonly routes: readonly RouteSummary[];
  /** The exchange rate of the admin, or `null` when it has none (AC25). */
  readonly vndPerUsd: number | null;
  /** The channels with a well-formed value, for the state with no route (AC14). */
  readonly contactLinks: readonly ContactLinkModel[];
  /** The id of the H1 of the page, which names the list. */
  readonly labelledBy: string;
}

/**
 * The cards of the route list (USR-ROUT01.5): a `ul` named by the H1, one card per route in the order of the admin
 * (AC13), its name an H2; three columns from 900px, two from 600px, one below, never a row that scrolls sideways. With
 * no route in the language, the state of USR-ROUT01.12 instead (AC14): a heading, a line of text, and the chat buttons
 * of the configuration, which send generate_lead with `routes_empty`; with no channel either, the text alone.
 */
export function RouteList({ routes, vndPerUsd, contactLinks, labelledBy }: RouteListProps) {
  const t = useTranslations('Routes');

  if (routes.length === 0) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyIcon}>
          <RouteIcon />
        </span>
        <h2 className={styles.emptyTitle}>{t('emptyTitle')}</h2>
        <p className={styles.emptyText}>{t('emptyText')}</p>
        {contactLinks.length > 0 ? (
          <ul className={`ld-chat ${styles.emptyChat}`}>
            {contactLinks.map((link) => (
              <li key={link.channel}>
                <ContactLink link={link} location="routes_empty" />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  return (
    <ul className={styles.grid} aria-labelledby={labelledBy}>
      {routes.map((route, index) => (
        <li key={route.id}>
          <RouteCard
            route={route}
            vndPerUsd={vndPerUsd}
            headingLevel={2}
            sizes={ROUTE_CARD_SIZES}
            imageLoading={imageLoadingAt(index)}
          />
        </li>
      ))}
    </ul>
  );
}
