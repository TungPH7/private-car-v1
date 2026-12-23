import { useId } from 'react';

import { useTranslations } from 'next-intl';

import { RouteIcon } from '~/components/icon';
import { HourlyHireLink } from '~/features/day-trips/components/hourly-hire-link';
import { TourCard } from '~/features/day-trips/components/tour-card';
import { CtaBand } from '~/features/routes/components/cta-band';
import { imageLoadingAt, ROUTE_CARD_SIZES } from '~/features/routes/components/route-list';
// The list of day trips is the route list with other words and other cards (USR-TRIP01 of design.md: "Như
// USR-ROUT01"): it takes the styles of its top, its grid and its empty state from there, rather than a copy of them.
import listStyles from '~/features/routes/components/route-list.module.css';
import { Accent, WordBreak } from '~/features/routes/components/routes-intro';
import introStyles from '~/features/routes/components/routes-intro.module.css';
import { ContactLink } from '~/features/site/components/contact-link';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';
import { type TourSummary } from '~/lib/tours/tour-schema';

import styles from './tour-list.module.css';

export interface TourListProps {
  /** The visible tours of the language, in the order of the admin. */
  readonly tours: readonly TourSummary[];
  /** The exchange rate of the admin, or `null` when it has none. */
  readonly vndPerUsd: number | null;
  /** The channels with a well-formed value, in the order of the design (AC31 of PCAR-8). */
  readonly contactLinks: readonly ContactLinkModel[];
  /** Whether the admin has an hourly package, so that the page links to the hourly car hire. */
  readonly hasHourlyPackages: boolean;
}

/**
 * The list of day trips (USR-TRIP01.2–.5, .11–.13 of docs/specs/PCAR-104/design.md), in the words of the SEO section of
 * the SPEC: the label, the one H1 with its highlighted words, and the description; then a `ul` named by the H1 with one
 * card per tour in the order of the admin, its name an H2, three columns from 900px, two from 600px, one below (AC1);
 * and the call to action, whose chat buttons send generate_lead with `day_trips_cta`. With no visible tour in the
 * language, the state that says so instead (AC2): a heading, a line of text and the chat buttons of the configuration,
 * which send `day_trips_empty`, and no call to action, as the state has the buttons already. Under either, the link to
 * the hourly car hire while the admin has a package. A server component.
 */
export function TourList({ tours, vndPerUsd, contactLinks, hasHourlyPackages }: TourListProps) {
  const t = useTranslations('DayTrips');
  const titleId = useId();

  return (
    <>
      <div className={introStyles.intro}>
        {/* USR-TRIP01.2: a label, not a heading. */}
        <p className="ld-eyebrow">{t('eyebrow')}</p>
        {/* USR-TRIP01.3 */}
        <h1 id={titleId} className={introStyles.title}>
          {t.rich('title', { accent: Accent, wbr: WordBreak })}
        </h1>
        {/* USR-TRIP01.4 */}
        <p className={introStyles.lead}>{t('lead')}</p>
      </div>

      <div className={styles.list}>
        {tours.length === 0 ? (
          // USR-TRIP01.12
          <div className={listStyles.empty}>
            <span className={listStyles.emptyIcon}>
              <RouteIcon />
            </span>
            <h2 className={listStyles.emptyTitle}>{t('emptyTitle')}</h2>
            <p className={listStyles.emptyText}>{t('emptyText')}</p>
            {contactLinks.length > 0 ? (
              <ul className={`ld-chat ${listStyles.emptyChat}`}>
                {contactLinks.map((link) => (
                  <li key={link.channel}>
                    <ContactLink link={link} location="day_trips_empty" />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          // USR-TRIP01.5
          <ul className={listStyles.grid} aria-labelledby={titleId}>
            {tours.map((tour, index) => (
              <li key={tour.id}>
                <TourCard
                  tour={tour}
                  vndPerUsd={vndPerUsd}
                  headingLevel={2}
                  sizes={ROUTE_CARD_SIZES}
                  imageLoading={imageLoadingAt(index)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* USR-TRIP01.11: with no package, no link and no space for it. */}
      {hasHourlyPackages ? <HourlyHireLink className={styles.hourlyHire} /> : null}

      {/* USR-TRIP01.13: under the cards only; the state with no tour has its own chat buttons. */}
      {tours.length > 0 ? (
        <div className={styles.cta}>
          <CtaBand
            title={t('ctaTitle')}
            text={t('ctaText')}
            contactLinks={contactLinks}
            location="day_trips_cta"
          />
        </div>
      ) : null}
    </>
  );
}
