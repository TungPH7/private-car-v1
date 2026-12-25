import { CarIcon, UserIcon } from '~/components/icon';
import { RouteSection } from '~/features/routes/components/route-section';
import {
  type RoutePriceCardText,
  useRoutePrices,
} from '~/features/routes/components/use-route-prices';
import { VndText } from '~/features/routes/components/vnd-text';
import { ContactLink } from '~/features/site/components/contact-link';
import { type PlaceRef, type RoutePrice } from '~/lib/routes/route-schema';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';

import styles from './route-prices.module.css';

export interface RoutePricesProps {
  readonly origin: PlaceRef;
  readonly destination: PlaceRef;
  /** The cars with a price, in the order of the api. */
  readonly prices: readonly RoutePrice[];
  /** The exchange rate of the admin, or `null` when it has none: the cards show VND only. */
  readonly vndPerUsd: number | null;
  /** The channels with a well-formed value, in the order of the design (AC31 of PCAR-8). */
  readonly contactLinks: readonly ContactLinkModel[];
}

/** The card of one car: its seats and a person per passenger, its price, and how many passengers it fits. */
function PriceCard({ card }: { readonly card: RoutePriceCardText }) {
  return (
    <li className={`ld-price-card ${styles.card}`}>
      <div className={styles.top}>
        <p className="ld-price-card__head">
          <CarIcon />
          {card.label}
        </p>
        <span className={styles.people} aria-hidden="true">
          {Array.from({ length: card.passengers }, (_, index) => (
            <UserIcon key={index} />
          ))}
        </span>
      </div>
      <p className={`ld-price-card__vnd ${styles.vnd}`}>
        <VndText {...card.price.vndParts} unitClassName={styles.unit} />
      </p>
      {card.price.usd === null ? null : (
        <p className="ld-price-card__usd" aria-label={card.price.usd.label}>
          {card.price.usd.text}
        </p>
      )}
      <p className="ld-price-card__fits">
        <UserIcon />
        {card.fits}
      </p>
    </li>
  );
}

/**
 * The prices of a route page (USR-ROUT02.9–.12 of PCAR-140; AC12): the section `prices`, with the note that the price is
 * per car as a chip under its H2; a card per car with a price, a variant of `ld-price-card` of routes.css; then, from
 * 900px only, "Book by chat" and the chat buttons of the configuration, as the contact bar of the bottom of the page is
 * there below that width (USR-ROUT02.21). They open each channel with no message written in advance and send
 * generate_lead with `route_prices`. A tour page has `PriceCards`. A server component.
 */
export function RoutePrices({
  origin,
  destination,
  prices,
  vndPerUsd,
  contactLinks,
}: RoutePricesProps) {
  const text = useRoutePrices(origin, destination, prices, vndPerUsd);

  return (
    <RouteSection
      id="prices"
      title={text.title}
      lead={
        <p className={`ld-chip ${styles.note}`}>
          <CarIcon />
          {text.note}
        </p>
      }
    >
      <ul className={styles.cards}>
        {/* USR-ROUT02.10, .11 */}
        {text.cards.map((card) => (
          <PriceCard key={card.vehicleType} card={card} />
        ))}
      </ul>
      {/* USR-ROUT02.12 */}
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
    </RouteSection>
  );
}
