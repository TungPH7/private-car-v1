import { type ReactNode } from 'react';

import styles from './card-row.module.css';

/**
 * How wide a card shows: a third of the 1200px column from 900px, 78% of the screen in the row that scrolls sideways
 * below, so the browser picks the width of each image from the `srcset` of next/image.
 */
export const CARD_ROW_SIZES = '(min-width: 1200px) 384px, (min-width: 900px) 33vw, 78vw';

export interface CardRowProps<T extends { readonly id: string }> {
  /** The name of the group: the H2 above the row. */
  readonly label: string;
  /** The items of the cards, at most 3, in the order of the admin. */
  readonly items: readonly T[];
  /**
   * The card of an item, named by an H3, as it sits under an H2, with the sizes {@link CARD_ROW_SIZES} and its image
   * lazy, as the cover is the one image of the page that loads first.
   */
  readonly renderCard: (item: T) => ReactNode;
}

/**
 * The row of cards at the end of a page (USR-ROUT02.18, USR-TRIP02.26): three columns from 900px; below, a row that
 * scrolls sideways with CSS only, each card a tab stop of its own that the browser scrolls into the frame when it takes
 * the focus. A server component.
 */
export function CardRow<T extends { readonly id: string }>({
  label,
  items,
  renderCard,
}: CardRowProps<T>) {
  return (
    <div role="group" aria-label={label}>
      <ul className={styles.cards}>
        {items.map((item) => (
          <li key={item.id} className={styles.card}>
            {renderCard(item)}
          </li>
        ))}
      </ul>
    </div>
  );
}
