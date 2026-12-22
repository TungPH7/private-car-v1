import { type ReactNode, useId } from 'react';

import { CarIcon, UsersIcon } from '~/components/icon';
import { usePriceCards } from '~/features/routes/components/use-price-cards';
import { ContactLink } from '~/features/site/components/contact-link';
import { type RoutePrice } from '~/lib/routes/route-schema';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';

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
   * The channels with a well-formed value, in the order of the design (AC31 of PCAR-8). None by default: a tour page has
   * no chat buttons beside its prices (USR-TRIP02.12).
   */
  readonly contactLinks?: readonly ContactLinkModel[];
  /** From 900px, the cards one under the other in a column of 380px, as on a tour page (USR-TRIP02.12). */
  readonly stacked?: boolean;
  /**
   * What stands beside the cards from 900px and under their note below it, as the WhatsApp form of a tour page
   * (USR-TRIP02.15). A child that renders nothing leaves no space.
   */
  readonly children?: ReactNode;
}

/**
 * The prices of a route page (USR-ROUT02.9–.12; AC17, AC24, AC25) and of a tour page (USR-TRIP02.12–.14; AC4 of
 * PCAR-104): a section named by its H2, the cards of the cars with a price as the items of one list (`ld-price-card` of
 * routes.css), the note of what the price covers, in sight and not in a tooltip; then, for a page that gives channels,
 * "Book by chat" and the chat buttons of the configuration. Those open each channel as the header does, with no message
 * written in advance, and send generate_lead with `route_prices`; they show from 900px only, where the contact bar of
 * the bottom of the page does not (USR-ROUT02.21). With no channel, no buttons. A tour page gives its WhatsApp form as
 * the child, which stands beside the cards. A server component.
 */
export function PriceCards({
  title,
  note,
  prices,
  vndPerUsd,
  contactLinks = [],
  stacked = false,
  children,
}: PriceCardsProps) {
  const titleId = useId();
  const text = usePriceCards(prices, vndPerUsd);

  const cards = (
    <>
      <ul className={styles.cards}>
        {/* USR-ROUT02.10, .11, USR-TRIP02.13, .14: only the cars with a price (AC24). */}
        {text.cards.map((card) => (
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
    </>
  );

  return (
    <section className={stacked ? styles.stacked : undefined} aria-labelledby={titleId}>
      {/* USR-ROUT02.9, USR-TRIP02.12 */}
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {children === undefined ? (
        cards
      ) : (
        <div className={styles.columns}>
          <div>{cards}</div>
          {children}
        </div>
      )}
      {/* USR-ROUT02.12: from 900px. */}
      {contactLinks.length > 0 ? (
        <div className={styles.chat}>
          <p className={styles.chatLabel}>{text.bookByChat}</p>
          <ul className="ld-chat">
            {contactLinks.map((link) => (
              <li key={link.channel}>
                <ContactLink link={link} location="route_prices" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
