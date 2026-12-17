import { useTranslations } from 'next-intl';

import { ContactIcon, ContactLink } from '~/features/site/components/contact-link';
import {
  chatAppNames,
  type ContactLink as ContactLinkModel,
} from '~/lib/site-settings/contact-links';

export interface ContactBarProps {
  /** The channels with a well-formed value, in the order of the design (AC31 of PCAR-8). */
  readonly contactLinks: readonly ContactLinkModel[];
}

/**
 * The contact bar at the bottom of a route page (USR-ROUT02.21; AC21; `ld-contactbar` of routes.css): a nav named
 * "Contact", fixed at the bottom of the screen below 900px and hidden from 900px, where the chat buttons stand beside
 * the prices. Its background is solid, never glass, so it does not blur again on each frame of a scroll (NFR6), and its
 * height never changes, so it shifts nothing (CLS). The page keeps room for it at the bottom, so it never covers the end
 * of the page. One row of the chat buttons of the configuration, every channel with a value however many, which scrolls
 * sideways and fades at its end while a button is still out of the frame, over the solid bar: the first one, WhatsApp when it has a value, is the primary button, the others are chat buttons. Each opens
 * its channel at once, as the header does, with no message written in advance, and sends generate_lead with
 * `route_contact_bar`. No bar when no channel has a value. A server component; the buttons are its client islands.
 * Epic 8 replaces it with the floating contact button of the whole site (Q11 of the SPEC of PCAR-52).
 */
export function ContactBar({ contactLinks }: ContactBarProps) {
  const t = useTranslations('RouteEnd');
  const tChannel = useTranslations('ContactChannel');

  const [primary, ...others] = contactLinks;
  if (primary === undefined) return null;
  const isPhone = primary.channel === 'phone';

  return (
    <nav className="ld-contactbar" aria-label={t('contactBar')}>
      <div className="ld-contactbar__row">
        <ContactLink link={primary} location="route_contact_bar" className="ld-btn ld-btn--primary">
          <ContactIcon phone={isPhone} />
          {isPhone ? tChannel('phone') : chatAppNames[primary.channel]}
        </ContactLink>
        {others.map((link) => (
          <ContactLink key={link.channel} link={link} location="route_contact_bar" />
        ))}
      </div>
    </nav>
  );
}
