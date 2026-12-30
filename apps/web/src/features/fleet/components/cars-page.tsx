import { useLocale, useTranslations } from 'next-intl';

import { CarIcon } from '~/components/icon';
import { defaultLocale, isLocale } from '~/config/i18n';
import { CarSection } from '~/features/fleet/components/car-section';
import { DriversStrip } from '~/features/fleet/components/drivers-strip';
import { FleetPageHead } from '~/features/fleet/components/fleet-page-head';
import { carFromPrice } from '~/features/fleet/model/car-from-price';
import { CtaBand } from '~/features/routes/components/cta-band';
import { carOpeningMessage, openingMessage } from '~/lib/chat/opening-message';
import { type Driver } from '~/lib/fleet/driver-schema';
import { type VehicleTypeDetails } from '~/lib/fleet/vehicle-type-schema';
import { type RouteListResponse } from '~/lib/routes/route-schema';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { type SiteSettings } from '~/lib/site-settings/site-settings-schema';

import styles from './cars-page.module.css';

export interface CarsPageProps {
  readonly settings: Pick<SiteSettings, 'brandName' | 'openingMessages' | 'contactChannels'>;
  /** Every vehicle type, in the order of the api. */
  readonly vehicleTypes: readonly VehicleTypeDetails[];
  /** The visible routes of the language, for the "From" prices; `null` while the web has never read them. */
  readonly routeList: RouteListResponse | null;
  /** The drivers who show, for the band to their page; none takes the band off the page. */
  readonly drivers: readonly Driver[];
}

/**
 * The page of the cars (USR-FLT01 of docs/specs/PCAR-154/design.md; AC1–AC5): the breadcrumb, the H1, the lead and a
 * jump button per vehicle type; a block for each of them, with the lowest price of the routes and a button that asks for
 * that car; the band to the page of the drivers, while one shows; then the call to action, whose message names no car.
 * With no channel there is neither a button nor the call to action. A server component: the links of the channels and "Ask for this car" are its client islands.
 */
export function CarsPage({ settings, vehicleTypes, routeList, drivers }: CarsPageProps) {
  const t = useTranslations('Cars');
  const tRoute = useTranslations('RoutePage');
  const tMessage = useTranslations('TripBooking.message');
  const activeLocale = useLocale();

  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
  // The channels of the configuration with a well-formed value, as in the footer (AC31 of PCAR-8).
  const contactLinks = buildContactLinks(settings.contactChannels, {
    message: openingMessage(settings, locale),
  });

  return (
    <>
      <div className={styles.head}>
        {/* USR-FLT01.1 */}
        <FleetPageHead current={t('breadcrumb')} title={t('title')} lead={t('lead')} />
        {/* USR-FLT01.2 */}
        <nav aria-label={t('jumpLabel')}>
          <ul className={styles.jump}>
            {vehicleTypes.map(({ code }) => (
              <li key={code}>
                <a className={styles.jumpLink} href={`#${code}`}>
                  <CarIcon />
                  {tRoute(`offer.${code}.name`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      {/* USR-FLT01.3–.8 */}
      <div>
        {vehicleTypes.map((car, index) => (
          <CarSection
            key={car.code}
            car={car}
            fromPrice={carFromPrice(routeList?.routes ?? [], car.code)}
            vndPerUsd={routeList?.vndPerUsd ?? null}
            canAsk={contactLinks.length > 0}
            askMessage={carOpeningMessage(settings, locale, car.code, tMessage)}
            priority={index === 0}
          />
        ))}
      </div>
      {/* USR-FLT01.9 */}
      <DriversStrip drivers={drivers} />
      {/* USR-FLT01.10: with no channel, no band and no space for it. */}
      {contactLinks.length > 0 ? (
        <div className={drivers.length > 0 ? styles.ctaAfterBand : styles.cta}>
          <CtaBand
            title={t('ctaTitle')}
            text={t('ctaText')}
            contactLinks={contactLinks}
            location="cars_cta"
            narrowActions
          />
        </div>
      ) : null}
    </>
  );
}
