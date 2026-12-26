'use client';

import { type ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import { ChatIcon, PhoneIcon } from '~/components/icon';

import { type LeadLocation, trackLead } from '~/lib/analytics/lead';
import {
  chatAppNames,
  type ContactLink as ContactLinkModel,
} from '~/lib/site-settings/contact-links';

interface ContactLinkProps {
  link: ContactLinkModel;
  /** Where the link is, the lead_location of the generate_lead its click sends (AC36). */
  location: LeadLocation;
  /** The classes of the link; the chat button `ld-chat__btn` of the footer when left out. */
  className?: string;
  /** The accessible name, for a button whose text hides, such as "Chat with us" under 900px. */
  ariaLabel?: string;
  /** What the link shows; the coloured dot and the name of the channel when left out. */
  children?: ReactNode;
}

/** An icon of a channel: the chat bubble, or the handset of a call. Decorative: the link has the name. */
export function ContactIcon({ phone = false }: { phone?: boolean }) {
  return phone ? <PhoneIcon /> : <ChatIcon />;
}

/**
 * The link of one contact channel, for the footer, the header and the mobile menu: the one place that opens a channel.
 * Its click sends the `generate_lead` of the channel and of the place of the link, and the channel opens at once: the
 * handler never holds the click back, and the event waits in the data layer of gtag.js, which sends it in the
 * background, or goes nowhere on a page with no GA4 or Google Ads ID (AC36, AC37 of PCAR-8). The link comes from
 * `buildContactLinks()`, which has already dropped a channel with no value or a malformed one (AC31, NFR11). A chat app
 * opens in a new tab; a call stays on the page. By default it is the chat button `ld-chat__btn` of the design system,
 * as in the footer. A client component for its click; its markup is still in the HTML of the server.
 */
export function ContactLink({
  link,
  location,
  className = 'ld-chat__btn',
  ariaLabel,
  children,
}: ContactLinkProps) {
  const t = useTranslations('ContactChannel');
  const label = link.channel === 'phone' ? t('phone') : chatAppNames[link.channel];

  return (
    <a
      className={className}
      href={link.href}
      aria-label={ariaLabel}
      onClick={() => trackLead(link.channel, location)}
      {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children ?? (
        <>
          <span className={`ld-chat__dot ld-chat__dot--${link.channel}`}>
            <ContactIcon phone={link.channel === 'phone'} />
          </span>
          {label}
        </>
      )}
    </a>
  );
}
