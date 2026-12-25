import { useTranslations } from 'next-intl';

import { ArrowLeftIcon, CarIcon, ClockIcon, PlaneIcon, RouteIcon } from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { RouteLine } from '~/features/routes/components/route-line';
import { useRouteHero } from '~/features/routes/components/use-route-hero';
import { Link } from '~/i18n/navigation';
import { type RouteDetail } from '~/lib/routes/route-schema';

import styles from './route-hero.module.css';

/**
 * The width the browser asks for the cover, which spans the screen at every size (NFR2 of PCAR-140): the whole screen
 * below 900px, and 80% of it from 900px. On a 1350px desktop the browser then picks the 1080px image instead of the
 * 1920px one, so the LCP image weighs about a third; it is stretched by at most 1.25 times, as `object-fit: cover`
 * already crops it to the band.
 */
const COVER_SIZES = '(min-width: 900px) 80vw, 100vw';

export interface RouteHeroProps {
  readonly route: RouteDetail;
  /** The exchange rate of the admin, or `null` when it has none: the "from" price is in VND only (AC8). */
  readonly vndPerUsd: number | null;
}

/**
 * The top of a route page (USR-ROUT02.2–.7 of docs/specs/PCAR-140/design.md; AC5 to AC8): the cover edge to edge under
 * the glass header, the LCP of the page with `fetchpriority="high"`, or the ld-photo placeholder; then the plate over
 * its bottom edge, with the link back to the list, the name of the route as the one H1, the "from" price, the line of
 * the route, the time and the distance, and the chips. No text lies on the cover, so it reads on any photo. The HTML is
 * in the order of a phone; from 900px the grid moves the price to the right. A server component.
 */
export function RouteHero({ route, vndPerUsd }: RouteHeroProps) {
  const t = useTranslations('RoutePage');
  const text = useRouteHero(route, vndPerUsd);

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
      <div className={styles.plate}>
        {/* USR-ROUT02.3 */}
        <Link href="/routes" className={styles.back}>
          <ArrowLeftIcon />
          {t('allRoutes')}
        </Link>
        {/* USR-ROUT02.4 */}
        <h1 className={styles.title}>{route.name}</h1>
        {/* USR-ROUT02.5: the spaces between the parts are for text and screen readers; the CSS sets the gaps. */}
        <p className={styles.from}>
          <span>{text.fromLabel}</span> <span className={styles.fromVnd}>{text.fromPrice.vnd}</span>{' '}
          <span className={styles.fromUsd}>
            {text.fromPrice.usd === null ? null : (
              <>
                <span aria-label={text.fromPrice.usd.label}>{text.fromPrice.usd.text}</span>{' '}
              </>
            )}
            {text.perCar}
          </span>
        </p>
        {/* USR-ROUT02.6 */}
        <div className={styles.route}>
          <RouteLine
            from={route.origin.name}
            to={route.destination.name}
            stopCount={route.stops.length}
          />
          <p className={styles.facts}>
            <span className={styles.fact}>
              <ClockIcon />
              {text.duration}
            </span>{' '}
            <span className={styles.fact}>
              <RouteIcon />
              {text.distance}
            </span>
          </p>
        </div>
        {/* USR-ROUT02.7: labels, not buttons. */}
        <ul className={styles.chips}>
          {text.chips.map((chip) => (
            <li key={chip.key} className="ld-chip">
              {chip.isAirportPickup ? <PlaneIcon /> : <CarIcon />}
              {chip.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
