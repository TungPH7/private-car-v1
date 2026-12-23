import { useTranslations } from 'next-intl';

import { ArrowRightIcon } from '~/components/icon';
// The same card across the column as the way back of a route (USR-TRIP01.11 of design.md: "như USR-ROUT02.17").
import styles from '~/features/routes/components/return-trip-link.module.css';
import { Link } from '~/i18n/navigation';
import { HOURLY_CAR_HIRE_HREF } from '~/lib/tours/tour-href';

export interface HourlyHireLinkProps {
  /** The class of the card, from the page, which sets the space above it. */
  readonly className: string | undefined;
}

/**
 * The link from the list of day trips to the hourly car hire in the same language (USR-TRIP01.11; AC1, AC2): a card
 * across the column with the label, the line of text and an arrow. The link covers the card and holds both texts, as the
 * SEO section of the SPEC of Epic PCAR-104 asks of its anchor. The page renders it only when there is a package. A
 * server component.
 */
export function HourlyHireLink({ className }: HourlyHireLinkProps) {
  const t = useTranslations('DayTrips');

  return (
    <div className={`${styles.card} ${className ?? ''}`}>
      <Link className={`${styles.link} ${styles.text}`} href={HOURLY_CAR_HIRE_HREF}>
        <span className={styles.eyebrow}>{t('hourlyHireLabel')}</span> {t('hourlyHireText')}
      </Link>
      <ArrowRightIcon className={styles.arrow} />
    </div>
  );
}
