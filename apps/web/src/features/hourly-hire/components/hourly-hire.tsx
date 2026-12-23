import { type ReactNode, useId } from 'react';

import { useTranslations } from 'next-intl';

import { ClockIcon, PinIcon } from '~/components/icon';
import { PackageList } from '~/features/hourly-hire/components/package-list';
import { Checklist } from '~/features/routes/components/checklist';
import { CtaBand } from '~/features/routes/components/cta-band';
// The top of the page and the state with no package are those of the route list (USR-TRIP03 of design.md: "Như
// USR-ROUT01"): it takes their styles from there, rather than a copy of them.
import listStyles from '~/features/routes/components/route-list.module.css';
import { Accent, WordBreak } from '~/features/routes/components/routes-intro';
import introStyles from '~/features/routes/components/routes-intro.module.css';
import { ContactLink } from '~/features/site/components/contact-link';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';
import { type HourlyPackage } from '~/lib/tours/tour-schema';

import styles from './hourly-hire.module.css';

/** The cities of the service area, fixed strings of the web: the packages have one price list for all three. */
const SERVICE_AREA = ['hue', 'daNang', 'hoiAn'] as const;

/** What the price includes and does not, fixed strings of the web, in the order of the SPEC. */
const INCLUDED = ['carAndDriver', 'fuel', 'tollsAndParking'] as const;
const EXCLUDED = ['tickets', 'meals', 'guide', 'extras'] as const;

export interface HourlyHireProps {
  /** The packages, in the order of the admin. */
  readonly packages: readonly HourlyPackage[];
  /** The exchange rate of the admin, or `null` when it has none. */
  readonly vndPerUsd: number | null;
  /** The channels with a well-formed value, in the order of the design (AC31 of PCAR-8). */
  readonly contactLinks: readonly ContactLinkModel[];
  /** The WhatsApp form (USR-TRIP03.14), under the packages; not there with no package. */
  readonly children?: ReactNode;
}

/**
 * The page of the hourly car hire (USR-TRIP03.2–.22 of docs/specs/PCAR-104/design.md; AC11), in the words of the SEO
 * section of the SPEC: the label, the one H1 with its highlighted words, the description and the three cities of the
 * service area; the packages with their prices and the form; what the price includes and does not; and the call to
 * action, whose chat buttons send generate_lead with `hourly_hire_cta`. With no package, the state that says so instead
 * of all but the top: a heading, a line of text and the chat buttons of the configuration, which send
 * `hourly_hire_empty`. A server component.
 */
export function HourlyHire({ packages, vndPerUsd, contactLinks, children }: HourlyHireProps) {
  const t = useTranslations('HourlyHire');
  const areaId = useId();
  const hasPackages = packages.length > 0;

  return (
    <>
      <div className={introStyles.intro}>
        {/* USR-TRIP03.2: a label, not a heading. */}
        <p className="ld-eyebrow">{t('eyebrow')}</p>
        {/* USR-TRIP03.3 */}
        <h1 className={introStyles.title}>{t.rich('title', { accent: Accent, wbr: WordBreak })}</h1>
        {/* USR-TRIP03.4 */}
        <p className={introStyles.lead}>{t('lead')}</p>
      </div>

      {hasPackages ? (
        <>
          {/* USR-TRIP03.5 */}
          <div className={styles.area}>
            <p id={areaId} className={styles.areaTitle}>
              {t('areaTitle')}
            </p>
            <ul className={styles.cities} aria-labelledby={areaId}>
              {SERVICE_AREA.map((city) => (
                <li key={city} className="ld-chip">
                  <PinIcon />
                  {t(`area.${city}`)}
                </li>
              ))}
            </ul>
          </div>
          {/* USR-TRIP03.6–.20 */}
          <PackageList className={styles.packages} packages={packages} vndPerUsd={vndPerUsd}>
            {children}
          </PackageList>
          {/* USR-TRIP03.21 */}
          <Checklist
            className={styles.included}
            included={INCLUDED.map((line) => t(`included.${line}`))}
            excluded={EXCLUDED.map((line) => t(`excluded.${line}`))}
          />
          {/* USR-TRIP03.22: with no channel, no band and no space for it. */}
          {contactLinks.length > 0 ? (
            <div className={styles.cta}>
              <CtaBand
                title={t('ctaTitle')}
                text={t('ctaText')}
                contactLinks={contactLinks}
                location="hourly_hire_cta"
              />
            </div>
          ) : null}
        </>
      ) : (
        // USR-TRIP03.13
        <div className={`${listStyles.empty} ${styles.empty}`}>
          <span className={listStyles.emptyIcon}>
            <ClockIcon />
          </span>
          <h2 className={listStyles.emptyTitle}>{t('emptyTitle')}</h2>
          <p className={listStyles.emptyText}>{t('emptyText')}</p>
          {contactLinks.length > 0 ? (
            <ul className={`ld-chat ${listStyles.emptyChat}`}>
              {contactLinks.map((link) => (
                <li key={link.channel}>
                  <ContactLink link={link} location="hourly_hire_empty" />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </>
  );
}
