import { useId } from 'react';

import {
  BagIcon,
  BottleIcon,
  CarIcon,
  ChildIcon,
  PlugIcon,
  SnowflakeIcon,
  SuitcaseIcon,
  UserIcon,
  WifiIcon,
} from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { AskForCar } from '~/features/fleet/components/ask-for-car';
import { type CarSpecName, useCarSection } from '~/features/fleet/components/use-car-section';
import { Link } from '~/i18n/navigation';
import { type Amenity, type VehicleTypeDetails } from '~/lib/fleet/vehicle-type-schema';

import styles from './car-section.module.css';

type Icon = typeof CarIcon;

const SPEC_ICONS: Readonly<Record<CarSpecName, Icon>> = {
  passengers: UserIcon,
  largeSuitcases: SuitcaseIcon,
  smallBags: BagIcon,
};

const AMENITY_ICONS: Readonly<Record<Amenity, Icon>> = {
  'air-conditioning': SnowflakeIcon,
  'bottled-water': BottleIcon,
  'phone-charger': PlugIcon,
  wifi: WifiIcon,
  'child-seat': ChildIcon,
};

/**
 * How wide the photo shows (USR-FLT01.3): 88% of its frame, which takes 7 parts in 12 of the page beside the text from
 * 900px, with the 64px between them, and the whole column below that; the margin of the page is 16px, 24px from 600px.
 */
const PHOTO_SIZES =
  '(min-width: 1200px) 550px, (min-width: 900px) calc(51.4vw - 66px), (min-width: 600px) calc(88vw - 42px), calc(88vw - 28px)';

export interface CarSectionProps {
  readonly car: VehicleTypeDetails;
  /** The lowest price of the car among the visible routes, in VND; `null` when none has one (AC2). */
  readonly fromPrice: number | null;
  /** The exchange rate of the admin, or `null` when it has none: the price is in VND only. */
  readonly vndPerUsd: number | null;
  /** Whether a contact channel shows, so that "Ask for this car" has apps to offer. */
  readonly canAsk: boolean;
  /** The message of "Ask for this car", with the line of the car (AC4). */
  readonly askMessage: string | undefined;
  /** The first block of the page: its photo loads first, as the largest thing on the first screen (NFR3). */
  readonly priority?: boolean;
}

/**
 * The block of one vehicle type (USR-FLT01.3–.8 of docs/specs/PCAR-154/design.md; AC1–AC4): the photo with the number of
 * seats, the name, the model, the passengers and the luggage, the amenities that are on, the "From" price with the link
 * to the routes, and "Ask for this car". What the admin has not filled in is not there, but for the photo, whose place
 * takes a band of colour (AC3). The jump buttons of the page lead to its id. From 900px the photo and the text stand
 * side by side, and change sides from one block to the next. A server component.
 */
export function CarSection({
  car,
  fromPrice,
  vndPerUsd,
  canAsk,
  askMessage,
  priority = false,
}: CarSectionProps) {
  const titleId = useId();
  const text = useCarSection(car, fromPrice, vndPerUsd);

  return (
    <section id={car.code} className={styles.car} aria-labelledby={titleId}>
      {/* USR-FLT01.3 */}
      <div className={styles.media}>
        <MediaImage
          image={car.image}
          alt={text.imageAlt}
          sizes={PHOTO_SIZES}
          className={styles.photo}
          priority={priority}
        />
        <p className={`ld-chip ${styles.seats}`}>
          <CarIcon />
          {text.seats}
        </p>
      </div>
      <div className={styles.body}>
        {/* USR-FLT01.4 */}
        <h2 id={titleId} className={styles.name}>
          {text.name}
        </h2>
        {text.model === null ? null : (
          <p className={styles.model} lang={text.model.lang}>
            {text.model.text}
          </p>
        )}
        {/* USR-FLT01.5 */}
        <ul className={styles.specs}>
          {text.specs.map((spec) => {
            const SpecIcon = SPEC_ICONS[spec.name];
            return (
              <li key={spec.name} className={styles.spec}>
                <SpecIcon />
                <span className="ld-figure">{spec.count}</span>{' '}
                <span className={styles.specLabel}>{spec.label}</span>
              </li>
            );
          })}
        </ul>
        {/* USR-FLT01.6 */}
        {text.amenities.length === 0 ? null : (
          <ul className={styles.amenities} aria-label={text.amenitiesLabel}>
            {text.amenities.map((amenity) => {
              const AmenityIcon = AMENITY_ICONS[amenity.code];
              return (
                <li key={amenity.code} className={styles.amenity}>
                  <AmenityIcon />
                  {amenity.label}
                </li>
              );
            })}
          </ul>
        )}
        {text.from === null && !canAsk ? null : (
          <div className={styles.foot}>
            {/* USR-FLT01.7 */}
            {text.from === null ? null : (
              <div className={styles.from}>
                <p className={styles.fromLabel}>{text.from.label}</p>
                <p className="ld-from-price">{text.from.price.vnd}</p>
                {text.from.price.usd === null ? null : (
                  <p className={styles.usd} aria-label={text.from.price.usd.label}>
                    {text.from.price.usd.text}
                  </p>
                )}
                <Link className={styles.routes} href="/routes">
                  {text.from.link}
                </Link>
              </div>
            )}
            {/* USR-FLT01.8 */}
            {canAsk ? (
              <AskForCar car={text.name} message={askMessage} className={styles.ask ?? ''} />
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
