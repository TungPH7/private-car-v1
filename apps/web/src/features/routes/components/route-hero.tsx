import { useTranslations } from 'next-intl';

import { ArrowLeftIcon, ClockIcon, PlaneIcon, RulerIcon } from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { useRouteHero } from '~/features/routes/components/use-route-hero';
import { usdInBrackets } from '~/features/routes/components/use-route-price';
import { Link } from '~/i18n/navigation';
import { type RouteDetail } from '~/lib/routes/route-schema';

import styles from './route-hero.module.css';

/** The cover spans the screen at every size (USR-ROUT02.2), so the browser picks its width from the screen. */
const COVER_SIZES = '100vw';

/** The key of the chip of the airport pickup, which has the plane icon of the badge of the route cards. */
const AIRPORT_CHIP = 'airport-pickup';

export interface RouteHeroProps {
  readonly route: RouteDetail;
  /** The exchange rate of the admin, or `null` when it has none: the "from" price is in VND only (AC25). */
  readonly vndPerUsd: number | null;
}

/**
 * The top of a route page (USR-ROUT02.2–.7; AC16): the cover edge to edge under the glass header, the LCP of the page
 * with `fetchpriority="high"`, or the ld-photo placeholder; then the sheet over its bottom edge, with the link back to
 * the list, the name of the route as the one H1, the "from" price, the time and the distance, and the chips. No text
 * lies on the cover, so it reads on any photo. A server component: all of it is in the HTML of the server.
 */
export function RouteHero({ route, vndPerUsd }: RouteHeroProps) {
  const t = useTranslations('RoutePage');
  const text = useRouteHero(route, vndPerUsd);
  const { fromPrice } = text;

  return (
    <div className={styles.hero}>
      {/* USR-ROUT02.2 */}
      <MediaImage
        image={route.coverImage}
        alt={text.coverAlt}
        sizes={COVER_SIZES}
        className={styles.cover}
        priority
      />
      <div className={`ld-sheet ${styles.sheet}`}>
        {/* USR-ROUT02.3 */}
        <Link href="/routes" className={styles.back}>
          <ArrowLeftIcon />
          {t('allRoutes')}
        </Link>
        <div className={styles.top}>
          {/* USR-ROUT02.4 */}
          <h1 className={styles.title}>{route.name}</h1>
          {/* USR-ROUT02.5: the spaces between the parts are for text and screen readers; the chip sets the gaps. */}
          <p className={`ld-price-chip ${styles.from}`}>
            <span className={`ld-price-chip__label ${styles.fromLabel}`}>{text.fromLabel}</span>{' '}
            <span className={`ld-price-chip__vnd ${styles.fromVnd}`}>{fromPrice.vnd}</span>
            {fromPrice.usd === null ? null : (
              <>
                {' '}
                <span className={styles.fromUsd} aria-label={fromPrice.usd.label}>
                  {usdInBrackets(fromPrice.usd.text)}
                </span>
              </>
            )}
          </p>
        </div>
        {/* USR-ROUT02.6 */}
        <p className={styles.meta}>
          <span className={styles.metaItem}>
            <ClockIcon />
            {text.duration}
          </span>{' '}
          <span className={styles.metaItem}>
            <RulerIcon />
            {text.distance}
          </span>
        </p>
        {/* USR-ROUT02.7: labels, not buttons. */}
        <ul className={styles.chips}>
          {text.chips.map((chip) => (
            <li key={chip.key} className="ld-chip">
              {chip.key === AIRPORT_CHIP ? <PlaneIcon /> : null}
              {chip.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
