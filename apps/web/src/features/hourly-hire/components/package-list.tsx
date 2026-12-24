import { type ReactNode, useId } from 'react';

import { CarIcon, ClockIcon, UsersIcon } from '~/components/icon';
import { usePackageList } from '~/features/hourly-hire/components/use-package-list';
import { VndLines } from '~/features/routes/components/vnd-lines';
import { type HourlyPackage } from '~/lib/tours/tour-schema';

import styles from './package-list.module.css';

export interface PackageListProps {
  /** The packages, in the order of the admin, at least one. */
  readonly packages: readonly HourlyPackage[];
  /** The exchange rate of the admin, or `null` when it has none: the cards show VND only. */
  readonly vndPerUsd: number | null;
  /** The class of the section, from the page, which sets the space above it. */
  readonly className?: string | undefined;
  /** What stands under the note, as the WhatsApp form (USR-TRIP03.14), which has its own space above it. */
  readonly children?: ReactNode;
}

/**
 * The packages of the hourly car hire (USR-TRIP03.6–.12 of docs/specs/PCAR-104/design.md; AC11): a section named by its
 * H2, a `ul` named by it too with a card per package (`ld-package` of trips.css), its name an H3, then a `dl` with the
 * car as the term and its prices as the descriptions. Only the cars with a price and the extra prices the admin has set:
 * no empty cell, "0 VND" or "Contact us". Then the note that the price is per car, and the form of the page. A server
 * component: all of it is in the HTML of the server.
 */
export function PackageList({ packages, vndPerUsd, className, children }: PackageListProps) {
  const titleId = useId();
  const text = usePackageList(packages, vndPerUsd);

  return (
    <section className={className} aria-labelledby={titleId}>
      {/* USR-TRIP03.6 */}
      <h2 id={titleId} className={styles.title}>
        {text.title}
      </h2>
      {/* USR-TRIP03.7 */}
      <ul className={styles.packages} aria-labelledby={titleId}>
        {text.cards.map((card) => (
          <li key={card.id}>
            {/* USR-TRIP03.8 */}
            <article className="ld-package">
              {/* USR-TRIP03.9 */}
              <h3 className="ld-package__title">
                <ClockIcon />
                {card.name}
              </h3>
              <dl className={`ld-package__cars ${styles.cars}`}>
                {/* USR-TRIP03.10 */}
                {card.cars.map((car) => (
                  <div key={car.vehicleType} className="ld-package__car">
                    <dt className="ld-price-card__head">
                      <CarIcon />
                      {car.label}
                    </dt>
                    <VndLines {...car.price.vndParts} />
                    {car.price.usd === null ? null : (
                      <dd className="ld-price-card__usd" aria-label={car.price.usd.label}>
                        {car.price.usd.text}
                      </dd>
                    )}
                    <dd className="ld-price-card__fits">
                      <UsersIcon />
                      {car.fits}
                    </dd>
                    {/* USR-TRIP03.11 */}
                    {car.extras.length > 0 ? (
                      <dd className="ld-package__extras">
                        {car.extras.map((extra) => (
                          <p key={extra.kind} className="ld-package__extra">
                            <span>{extra.label}</span>{' '}
                            <span className="ld-package__extra-value">
                              {extra.vnd}
                              {extra.usd === null ? null : (
                                <>
                                  {' '}
                                  <span aria-label={extra.usd.label}>{extra.usd.text}</span>
                                </>
                              )}
                            </span>
                          </p>
                        ))}
                      </dd>
                    ) : null}
                  </div>
                ))}
              </dl>
            </article>
          </li>
        ))}
      </ul>
      {/* USR-TRIP03.12 */}
      <p className={styles.note}>{text.note}</p>
      {children}
    </section>
  );
}
