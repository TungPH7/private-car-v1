import { useId } from 'react';

import { CarIcon } from '~/components/icon';
import { ContactLink } from '~/features/site/components/contact-link';
import { type LeadLocation } from '~/lib/analytics/lead';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';

export interface CtaBandProps {
  /** The H2 of the band, in the language of the page. */
  readonly title: string;
  /** The line under the H2. */
  readonly text: string;
  /** The channels with a well-formed value, in the order of the design (AC31 of PCAR-8). */
  readonly contactLinks: readonly ContactLinkModel[];
  /** The lead_location of the generate_lead its buttons send: `routes_cta` on the route list. */
  readonly location: LeadLocation;
}

/** The curved dashed road behind the text, on the right half of the band, and the small car standing on it. */
function CtaDecoration() {
  return (
    <svg
      className="ld-cta__deco"
      viewBox="0 0 400 200"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path className="ld-cta__path" d="M-20 170C80 160 120 60 220 80S330 170 420 40" />
      <CarIcon className="ld-cta__car" x="206" y="52" width="28" height="28" />
    </svg>
  );
}

/**
 * The call to action (USR-ROUT01.13, `ld-cta` of routes.css; USR-ROUT02.19 uses it again with its own words): a band of
 * blue with an H2, a line of text and the chat buttons of the configuration, which open each channel as the footer
 * does, with no message written in advance, and send generate_lead with the location of the band. The car stands still:
 * the design makes its motion optional. With no channel there is nothing to do, so there is no band.
 */
export function CtaBand({ title, text, contactLinks, location }: CtaBandProps) {
  const titleId = useId();

  if (contactLinks.length === 0) return null;

  return (
    <section className="ld-cta" aria-labelledby={titleId}>
      <CtaDecoration />
      <div>
        <h2 id={titleId} className="ld-cta__title">
          {title}
        </h2>
        <p className="ld-cta__text">{text}</p>
      </div>
      <ul className="ld-chat">
        {contactLinks.map((link) => (
          <li key={link.channel}>
            <ContactLink link={link} location={location} />
          </li>
        ))}
      </ul>
    </section>
  );
}
