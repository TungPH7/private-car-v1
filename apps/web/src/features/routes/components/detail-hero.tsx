import { type ReactNode } from 'react';

import { ArrowLeftIcon } from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { type RoutePriceText, usdInBrackets } from '~/features/routes/components/use-route-price';
import { Link } from '~/i18n/navigation';
import { type ImageRef } from '~/lib/routes/route-schema';

import styles from './detail-hero.module.css';

/** A short fact or a chip under the name, with its icon when it has one. */
export interface DetailHeroItem {
  readonly key: string;
  readonly icon?: ReactNode;
  readonly label: string;
}

export interface DetailHeroProps {
  /** The cover, or `null`: the ld-photo placeholder. */
  readonly cover: ImageRef | null;
  readonly coverAlt: string;
  /** The `sizes` of the cover, which spans the screen. */
  readonly coverSizes: string;
  /** The link back to the list, without the language, such as `/routes`. */
  readonly backHref: string;
  readonly backLabel: string;
  /** The one H1 of the page. */
  readonly title: string;
  /** "from", before the lowest price. */
  readonly fromLabel: string;
  readonly fromPrice: RoutePriceText;
  /** The facts in one line, such as the time and the distance. */
  readonly facts: readonly DetailHeroItem[];
  /** The chips: labels, not buttons. */
  readonly chips: readonly DetailHeroItem[];
}

/**
 * The top of the page of a tour (USR-TRIP02.2–.7), that of a route being `RouteHero`: the cover edge to edge under the
 * glass header, the LCP of the page with `fetchpriority="high"`, or the ld-photo placeholder; then the sheet over its
 * bottom edge, with the link back to the list, the name as the one H1, the "from" price, the facts and the chips. No
 * text lies on the cover, so it reads on any photo. A server component: all of it is in the HTML of the server.
 */
export function DetailHero({
  cover,
  coverAlt,
  coverSizes,
  backHref,
  backLabel,
  title,
  fromLabel,
  fromPrice,
  facts,
  chips,
}: DetailHeroProps) {
  return (
    <div className={styles.hero}>
      {/* USR-TRIP02.2 */}
      <MediaImage
        image={cover}
        alt={coverAlt}
        sizes={coverSizes}
        className={styles.cover}
        priority
      />
      <div className={`ld-sheet ${styles.sheet}`}>
        {/* USR-TRIP02.3 */}
        <Link href={backHref} className={styles.back}>
          <ArrowLeftIcon />
          {backLabel}
        </Link>
        <div className={styles.top}>
          {/* USR-TRIP02.4 */}
          <h1 className={styles.title}>{title}</h1>
          {/* USR-TRIP02.5: the spaces between the parts are for text and screen readers; the chip sets the gaps. */}
          <p className={`ld-price-chip ${styles.from}`}>
            <span className={`ld-price-chip__label ${styles.fromLabel}`}>{fromLabel}</span>{' '}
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
        {/* USR-TRIP02.6: each fact and the space after it, for text and screen readers. */}
        <p className={styles.meta}>
          {facts.flatMap((fact, index) => [
            index === 0 ? '' : ' ',
            <span key={fact.key} className={styles.metaItem}>
              {fact.icon}
              {fact.label}
            </span>,
          ])}
        </p>
        {/* USR-TRIP02.7: labels, not buttons. */}
        <ul className={styles.chips}>
          {chips.map((chip) => (
            <li key={chip.key} className="ld-chip">
              {chip.icon}
              {chip.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
