import { type ReactNode, useId } from 'react';

import styles from './more-routes.module.css';

/**
 * How wide a card shows: a third of the 1200px column from 900px, 78% of the screen in the row that scrolls sideways
 * below (USR-ROUT02.18), so the browser picks the width of each image from the `srcset` of next/image.
 */
export const MORE_ROUTES_CARD_SIZES = '(min-width: 1200px) 384px, (min-width: 900px) 33vw, 78vw';

export interface MoreRoutesProps<T extends { readonly id: string }> {
  /** The H2 of the section, in the language of the page, as "More routes from {from}". */
  readonly title: string;
  /** The other routes or day trips from the same place, at most 3, in the order of the admin. */
  readonly items: readonly T[];
  /**
   * The card of an item: a `RouteCard` or a `TourCard` with a heading of level 3, as it sits under the H2, the sizes
   * {@link MORE_ROUTES_CARD_SIZES}, and its image lazy, as the cover is the one image of the page that loads first.
   */
  readonly renderCard: (item: T) => ReactNode;
  /** The space above the section, which the page sets, so that a section that is not there leaves none. */
  readonly className?: string | undefined;
}

/**
 * The other pages from the same place at the end of a page: the routes from the same origin on a route page
 * (USR-ROUT02.18; AC20 of PCAR-52), the day trips from the same city on the page of a tour (USR-TRIP02.26; AC21 of
 * PCAR-104). A section named by its H2, with the cards of the list of that page. Three columns from 900px; below, a row
 * that scrolls sideways with CSS only, a group named by the title, each card a tab stop of its own that the browser
 * scrolls into the frame when it takes the focus. Nothing with no item. A server component.
 */
export function MoreRoutes<T extends { readonly id: string }>({
  title,
  items,
  renderCard,
  className,
}: MoreRoutesProps<T>) {
  const titleId = useId();

  if (items.length === 0) return null;

  return (
    <section className={className} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <div className={styles.row} role="group" aria-labelledby={titleId}>
        <ul className={styles.cards}>
          {items.map((item) => (
            <li key={item.id} className={styles.card}>
              {renderCard(item)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
