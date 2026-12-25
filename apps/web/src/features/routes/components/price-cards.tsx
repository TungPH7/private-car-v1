import { type ReactNode, useId } from 'react';

import { CarIcon, UsersIcon } from '~/components/icon';
import { usePriceCards } from '~/features/routes/components/use-price-cards';
import { type RoutePrice } from '~/lib/routes/route-schema';

import styles from './price-cards.module.css';

export interface PriceCardsProps {
  /** The H2, which names the section. */
  readonly title: string;
  /** What the price covers, under the cards. */
  readonly note: string;
  /** The cars with a price, in the order of the api. */
  readonly prices: readonly RoutePrice[];
  /** The exchange rate of the admin, or `null` when it has none: the cards show VND only (AC25). */
  readonly vndPerUsd: number | null;
  /**
   * What stands beside the cards from 900px and under their note below it: the WhatsApp form (USR-TRIP02.15). A child
   * that renders nothing leaves no space.
   */
  readonly children?: ReactNode;
}

/**
 * The prices of a tour page (USR-TRIP02.12–.14; AC4 of PCAR-104): a section named by its H2, the cards of the cars with
 * a price as the items of one list (`ld-price-card` of routes.css), and the note of what the price covers, in sight and
 * not in a tooltip. From 900px they stand in a column of 380px, with the WhatsApp form of the page beside them; below it
 * the form is under the note. A route page has `RoutePrices`. A server component.
 */
export function PriceCards({ title, note, prices, vndPerUsd, children }: PriceCardsProps) {
  const titleId = useId();
  const cards = usePriceCards(prices, vndPerUsd);

  return (
    <section aria-labelledby={titleId}>
      {/* USR-TRIP02.12 */}
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <div className={styles.columns}>
        <div>
          <ul className={styles.cards}>
            {/* USR-TRIP02.13, .14: only the cars with a price (AC24). */}
            {cards.map((card) => (
              <li key={card.vehicleType} className="ld-price-card">
                <p className="ld-price-card__head">
                  <CarIcon />
                  {card.label}
                </p>
                <p className="ld-price-card__vnd">{card.price.vnd}</p>
                {card.price.usd === null ? null : (
                  <p className="ld-price-card__usd" aria-label={card.price.usd.label}>
                    {card.price.usd.text}
                  </p>
                )}
                <p className="ld-price-card__fits">
                  <UsersIcon />
                  {card.fits}
                </p>
              </li>
            ))}
          </ul>
          <p className={styles.note}>{note}</p>
        </div>
        {children}
      </div>
    </section>
  );
}
