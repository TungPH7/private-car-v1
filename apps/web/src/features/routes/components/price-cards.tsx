import { useId } from 'react';

import { CarIcon, UsersIcon } from '~/components/icon';
import { usePriceCards } from '~/features/routes/components/use-price-cards';
import { ContactLink } from '~/features/site/components/contact-link';
import { type RouteDetail } from '~/lib/routes/route-schema';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';

import styles from './price-cards.module.css';

export interface PriceCardsProps {
  readonly route: RouteDetail;
  /** The exchange rate of the admin, or `null` when it has none: the cards show VND only (AC25). */
  readonly vndPerUsd: number | null;
  /** The channels with a well-formed value, in the order of the design (AC31 of PCAR-8). */
  readonly contactLinks: readonly ContactLinkModel[];
}

/**
 * The prices of a route page (USR-ROUT02.9–.12; AC17, AC24, AC25): a section named by its H2, the cards of the cars
 * with a price as the items of one list (`ld-price-card` of routes.css), the note that the price is per car, then
 * "Book by chat" and the chat buttons of the configuration. Those open each channel as the header does, with no message
 * written in advance, and send generate_lead with `route_prices`; they show from 900px only, where the contact bar of
 * the bottom of the page does not (USR-ROUT02.21). With no channel, no buttons. A server component.
 */
export function PriceCards({ route, vndPerUsd, contactLinks }: PriceCardsProps) {
  const titleId = useId();
  const text = usePriceCards(route, vndPerUsd);

  return (
    <section className={styles.prices} aria-labelledby={titleId}>
      {/* USR-ROUT02.9 */}
      <h2 id={titleId} className={styles.title}>
        {text.title}
      </h2>
      <ul className={styles.cards}>
        {/* USR-ROUT02.10, .11: only the cars with a price (AC24). */}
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
      <p className={styles.note}>{text.note}</p>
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
