import { useLocale, useTranslations } from 'next-intl';

import { defaultLocale, isLocale } from '~/config/i18n';
import { DriverPhoto } from '~/features/fleet/components/driver-photo';
import { DriverProfile } from '~/features/fleet/components/driver-profile';
import { FleetPageHead } from '~/features/fleet/components/fleet-page-head';
import { driverAnchor } from '~/features/fleet/model/driver-anchor';
import { CtaBand } from '~/features/routes/components/cta-band';
import { openingMessage } from '~/lib/chat/opening-message';
import { type Driver } from '~/lib/fleet/driver-schema';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { type SiteSettings } from '~/lib/site-settings/site-settings-schema';

export interface DriversPageProps {
  readonly settings: Pick<SiteSettings, 'brandName' | 'openingMessages' | 'contactChannels'>;
  /** The drivers who show, in the order of the admin; none on a site with no driver yet (AC8). */
  readonly drivers: readonly Driver[];
  /** The moment of the request, for the years of driving. */
  readonly now: number;
}

/**
 * The page of the drivers (USR-FLT02 of docs/specs/PCAR-154/design.md; AC6–AC8): the breadcrumb, the H1, the lead and a
 * round photo with the name of each driver, which leads to their profile; a profile per driver; then the call to action.
 * With no driver, the lead says that the profiles are to come, and only the call to action follows; with no channel,
 * there is no call to action. A server component, with no script of its own (NFR2).
 */
export function DriversPage({ settings, drivers, now }: DriversPageProps) {
  const t = useTranslations('Drivers');
  const activeLocale = useLocale();

  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
  const hasDrivers = drivers.length > 0;
  // The channels of the configuration with a well-formed value, as in the footer (AC31 of PCAR-8).
  const contactLinks = buildContactLinks(settings.contactChannels, {
    message: openingMessage(settings, locale),
  });

  return (
    <>
      {/* USR-FLT02.1 */}
      <FleetPageHead
        current={t('breadcrumb')}
        title={t('title')}
        lead={t(hasDrivers ? 'lead' : 'leadEmpty')}
      />
      {hasDrivers ? (
        <>
          {/* USR-FLT02.2 */}
          <nav aria-label={t('stripLabel')}>
            <ul className="ld-driver-faces">
              {drivers.map(({ id, firstName, photo }) => (
                <li key={id}>
                  <a className="ld-driver-faces__link" href={`#${driverAnchor(id)}`}>
                    <DriverPhoto
                      photo={photo}
                      size="small"
                      alt=""
                      className="ld-driver-faces__photo"
                    />
                    <span className="ld-driver-faces__name">{firstName}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          {/* USR-FLT02.3–.7 */}
          <div className="ld-drivers">
            {drivers.map((driver, index) => (
              <DriverProfile key={driver.id} driver={driver} now={now} priority={index === 0} />
            ))}
          </div>
        </>
      ) : null}
      {/* USR-FLT02.8: with no channel, no band and no space for it. */}
      {contactLinks.length > 0 ? (
        <div className={hasDrivers ? 'ld-drivers__cta' : 'ld-drivers__cta ld-drivers__cta--alone'}>
          <CtaBand
            title={t('ctaTitle')}
            text={t('ctaText')}
            contactLinks={contactLinks}
            location="drivers_cta"
            narrowActions
          />
        </div>
      ) : null}
    </>
  );
}
