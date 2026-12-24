import { useTranslations } from 'next-intl';

import { ArrowRightIcon } from '~/components/icon';
import { Link } from '~/i18n/navigation';
import { type RouteSummary } from '~/lib/routes/route-schema';

import styles from './return-trip-link.module.css';

export interface ReturnTripLinkProps {
  /** The route of the way back, visible in the language of the page, or `null` when it does not show there (AC19). */
  readonly route: RouteSummary | null;
}

/**
 * The link to the way back at the end of a route page (USR-ROUT02.17 of PCAR-140; AC19): a card across the column that
 * is one link, so one tab stop, with the eyebrow "Return trip", the name of that route, its H1, and an arrow. Nothing
 * when the way back does not show in the language of the page. A server component.
 */
export function ReturnTripLink({ route }: ReturnTripLinkProps) {
  const t = useTranslations('RouteEnd');

  if (route === null) return null;

  return (
    <Link className={styles.card} href={`/routes/${route.slug}`}>
      <span className={styles.text}>
        <span className={styles.eyebrow}>{t('returnTrip')}</span>{' '}
        <span className={styles.name}>{route.name}</span>
      </span>
      <ArrowRightIcon className={styles.arrow} />
    </Link>
  );
}
