import { useTranslations } from 'next-intl';

import { ArrowRightIcon } from '~/components/icon';
import { Link } from '~/i18n/navigation';
import { type RouteSummary } from '~/lib/routes/route-schema';

import styles from './return-trip-link.module.css';

export interface ReturnTripLinkProps {
  /** The route of the way back, visible in the language of the page, or `null` when it does not show there (AC20). */
  readonly route: RouteSummary | null;
  /** The space above the card, which the page sets, so that a link that is not there leaves none. */
  readonly className?: string | undefined;
}

/**
 * The link to the way back at the end of a route page (USR-ROUT02.17; AC20): a card across the column, with the eyebrow
 * "Return trip", the name of that route and an arrow. The text of the link is the name of the route, its H1 (SEO section
 * of the SPEC of PCAR-52, USR-ROUT02, "Internal links"); the link covers the card, so the card is one tab stop. Nothing
 * when the way back does not show in the language of the page. A server component.
 */
export function ReturnTripLink({ route, className }: ReturnTripLinkProps) {
  const t = useTranslations('RouteEnd');

  if (route === null) return null;

  return (
    <div className={className === undefined ? styles.card : `${styles.card} ${className}`}>
      <div className={styles.text}>
        <p className={styles.eyebrow}>{t('returnTrip')}</p>
        <Link className={styles.link} href={`/routes/${route.slug}`}>
          {route.name}
        </Link>
      </div>
      <ArrowRightIcon className={styles.arrow} />
    </div>
  );
}
