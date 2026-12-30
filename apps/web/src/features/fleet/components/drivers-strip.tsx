import { useId } from 'react';

import { useTranslations } from 'next-intl';

import { ArrowRightIcon } from '~/components/icon';
import { DriverPhoto } from '~/features/fleet/components/driver-photo';
import { Link } from '~/i18n/navigation';
import { type Driver } from '~/lib/fleet/driver-schema';
import { DRIVERS_HREF } from '~/lib/fleet/fleet-href';

/** The most round photos of the band (AC5). */
const MAX_FACES = 3;

export interface DriversStripProps {
  /** The drivers who show, in the order of the admin. */
  readonly drivers: readonly Driver[];
}

/**
 * The band "Meet the drivers" of the page of the cars (USR-FLT01.9 of docs/specs/PCAR-154/design.md; AC5): the round
 * photos of the first three drivers at most, a decoration, and the link to their page. With no driver, no band.
 */
export function DriversStrip({ drivers }: DriversStripProps) {
  const t = useTranslations('Cars');
  const titleId = useId();

  if (drivers.length === 0) return null;

  return (
    <section className="ld-driver-band" aria-labelledby={titleId}>
      <div>
        <h2 id={titleId} className="ld-driver-band__title">
          {t('driversTitle')}
        </h2>
        <p className="ld-driver-band__text">{t('driversText')}</p>
      </div>
      <div className="ld-driver-band__end">
        <span className="ld-driver-band__faces" aria-hidden="true">
          {drivers.slice(0, MAX_FACES).map(({ id, photo }) => (
            <DriverPhoto
              key={id}
              photo={photo}
              size="small"
              alt=""
              className="ld-driver-band__face"
            />
          ))}
        </span>
        <Link className="ld-btn ld-btn--secondary" href={DRIVERS_HREF}>
          {t('driversLink')}
          <ArrowRightIcon />
        </Link>
      </div>
    </section>
  );
}
