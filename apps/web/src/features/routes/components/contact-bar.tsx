import { useTranslations } from 'next-intl';

import { ContactIcon, ContactLink } from '~/features/site/components/contact-link';
import { type LeadLocation } from '~/lib/analytics/lead';
import {
  chatAppNames,
  type ContactLink as ContactLinkModel,
} from '~/lib/site-settings/contact-links';

export interface ContactBarProps {
  /** The channels with a well-formed value, in the order of the language of the page (AC31 of PCAR-8, AC16 of PCAR-152). */
  readonly contactLinks: readonly ContactLinkModel[];
  /** The lead_location of the generate_lead its buttons send: `route_contact_bar` on a route page. */
  readonly location: LeadLocation;
}

/**
 * The contact bar at the bottom of a route page (USR-ROUT02.21; AC21; `ld-contactbar` of routes.css) and of the page of
 * a tour (USR-TRIP02.25 of PCAR-104): a nav named "Contact", fixed at the bottom of the screen below 900px and hidden
 * from 900px. Its background is solid, never glass, so it does not blur again on each frame of a scroll (NFR6), and its
 * height never changes, so it shifts nothing (CLS). The page keeps room for it at the bottom, so it never covers the end
 * of the page. One row of the chat buttons of the configuration, every channel with a value however many, which scrolls
 * sideways and fades at its end while a button is still out of the frame, over the solid bar: the page gives them in the
 * order of its language, so the first one, the app its guests use most, is the primary button, and the others are chat
 * buttons (AC16 of PCAR-152). Each opens its channel with the message of the page, and sends generate_lead with the
 * location of the bar. No bar when no channel has a value. A server component; the buttons are its client islands.
 */
export function ContactBar({ contactLinks, location }: ContactBarProps) {
  const t = useTranslations('RouteEnd');
  const tChannel = useTranslations('ContactChannel');

  const [primary, ...others] = contactLinks;
  if (primary === undefined) return null;
  const isPhone = primary.channel === 'phone';

  return (
    <nav className="ld-contactbar" aria-label={t('contactBar')}>
      <div className="ld-contactbar__row">
        <ContactLink link={primary} location={location} className="ld-btn ld-btn--primary">
          <ContactIcon phone={isPhone} />
          {isPhone ? tChannel('phone') : chatAppNames[primary.channel]}
        </ContactLink>
        {others.map((link) => (
          <ContactLink key={link.channel} link={link} location={location} />
        ))}
      </div>
    </nav>
  );
}
