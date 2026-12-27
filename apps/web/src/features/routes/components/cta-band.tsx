import { useId } from 'react';

import { CarIcon } from '~/components/icon';
import { ContactLink } from '~/features/site/components/contact-link';
import { type LeadLocation } from '~/lib/analytics/lead';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';

import styles from './cta-band.module.css';

export interface CtaBandProps {
  /** The H2 of the band, in the language of the page. */
  readonly title: string;
  /** The line under the H2. */
  readonly text: string;
  /** The channels with a well-formed value, in the order of the design (AC31 of PCAR-8). */
  readonly contactLinks: readonly ContactLinkModel[];
  /** The lead_location of the generate_lead its buttons send: `routes_cta` on the route list. */
  readonly location: LeadLocation;
  /**
   * The look of a route page (USR-ROUT02.19 of PCAR-140): from 900px, the chat buttons in a group of 420px at most, on
   * the right; and the H2 on balanced lines. Without it, the band of the other pages, as it was.
   */
  readonly narrowActions?: boolean;
}

/**
 * The curved dashed road behind the text, on the right half of the band, and the small car standing at its end. The road
 * stretches with the band, its stroke kept at 2px and its dashes at 6 and 8; the car is an icon of its own, so it keeps
 * its shape on any size of band.
 */
function CtaDecoration() {
  return (
    <div className="ld-cta__deco" aria-hidden="true">
      <svg className={styles.road} viewBox="0 0 400 200" preserveAspectRatio="none">
        <path
          className="ld-cta__path"
          d="M0 180C100 170 140 90 220 100S300 50 400 50"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <CarIcon className={`ld-cta__car ${styles.car}`} />
    </div>
  );
}

/**
 * The call to action (USR-ROUT01.13, `ld-cta` of routes.css; USR-ROUT02.19, USR-TRIP01.13 and USR-TRIP02.23 use it again
 * with their own words): a band of
 * blue with an H2, a line of text and the chat buttons of the configuration, which open each channel as the footer
 * does, with the message of the page (AC14 of PCAR-152), and send generate_lead with the location of the band. The car stands still:
 * the design makes its motion optional. With no channel there is nothing to do, so there is no band.
 */
export function CtaBand({
  title,
  text,
  contactLinks,
  location,
  narrowActions = false,
}: CtaBandProps) {
  const titleId = useId();

  if (contactLinks.length === 0) return null;

  return (
    <section className="ld-cta" aria-labelledby={titleId}>
      <CtaDecoration />
      <div>
        <h2
          id={titleId}
          className={narrowActions ? `ld-cta__title ${styles.balancedTitle}` : 'ld-cta__title'}
        >
          {title}
        </h2>
        <p className="ld-cta__text">{text}</p>
      </div>
      <ul className={narrowActions ? `ld-chat ${styles.narrowActions}` : 'ld-chat'}>
        {contactLinks.map((link) => (
          <li key={link.channel}>
            <ContactLink link={link} location={location} />
          </li>
        ))}
      </ul>
    </section>
  );
}
