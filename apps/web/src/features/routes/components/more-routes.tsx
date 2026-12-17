import { useId } from 'react';

import { useTranslations } from 'next-intl';

import { RouteCard } from '~/features/routes/components/route-card';
import { type PlaceRef, type RouteSummary } from '~/lib/routes/route-schema';

import styles from './more-routes.module.css';

/**
 * How wide a card shows: a third of the 1200px column from 900px, 78% of the screen in the row that scrolls sideways
 * below (USR-ROUT02.18), so the browser picks the width of each image from the `srcset` of next/image.
 */
export const MORE_ROUTES_CARD_SIZES = '(min-width: 1200px) 384px, (min-width: 900px) 33vw, 78vw';

export interface MoreRoutesProps {
  /** The origin of the route of the page, whose name, in the language of the page, is in the H2. */
  readonly origin: PlaceRef;
  /** The other visible routes from that origin, at most 3, in the order of the admin (`findMoreRoutes`). */
  readonly routes: readonly RouteSummary[];
  /** The exchange rate of the admin, or `null` when it has none: the cards show VND only (AC25). */
  readonly vndPerUsd: number | null;
  /** The space above the section, which the page sets, so that a section that is not there leaves none. */
  readonly className?: string | undefined;
}

/**
 * The other routes from the same origin at the end of a route page (USR-ROUT02.18; AC20): a section named by its H2,
 * "More routes from {from}", with the cards of the route list (USR-ROUT01.6), each named by an H3 as it sits under that
 * H2 (SEO section of the SPEC of PCAR-52, USR-ROUT02). Three columns from 900px; below, a row that scrolls sideways
 * with CSS only, a group named by the title, each card a tab stop of its own that the browser scrolls into the frame
 * when it takes the focus. Their photos load lazily: the cover is the one image of the page that loads first. Nothing
 * when no other route starts at the origin. A server component.
 */
export function MoreRoutes({ origin, routes, vndPerUsd, className }: MoreRoutesProps) {
  const t = useTranslations('RouteEnd');
  const titleId = useId();

  if (routes.length === 0) return null;

  return (
    <section className={className} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {t('moreRoutesTitle', { from: origin.name })}
      </h2>
      <div className={styles.row} role="group" aria-labelledby={titleId}>
        <ul className={styles.cards}>
          {routes.map((route) => (
            <li key={route.id} className={styles.card}>
              <RouteCard
                route={route}
                vndPerUsd={vndPerUsd}
                headingLevel={3}
                sizes={MORE_ROUTES_CARD_SIZES}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
