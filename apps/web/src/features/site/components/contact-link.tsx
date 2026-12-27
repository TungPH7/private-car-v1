'use client';

import { type MouseEvent, type ReactNode } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { ChatIcon, PhoneIcon } from '~/components/icon';

import { defaultLocale, isLocale } from '~/config/i18n';
import { getPathname } from '~/i18n/navigation';
import { type LeadLocation, trackLead } from '~/lib/analytics/lead';
import { isComputer } from '~/lib/chat/is-computer';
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
 *
 * Two channels differ (AC14, AC17 of PCAR-152). LINE takes the message of its link on a phone or a tablet only: on a
 * computer, the click opens the page of the account in its place, with a QR code to scan. WeChat opens no chat from a
 * link, so its button goes to the Contact page of the web, with the ID and the QR code; that is no contact yet, so it
 * sends no event.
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

  const activeLocale = useLocale();
  const content = children ?? (
    <>
      <span className={`ld-chat__dot ld-chat__dot--${link.channel}`}>
        <ContactIcon phone={link.channel === 'phone'} />
      </span>
      {label}
    </>
  );

  if (link.channel === 'wechat') {
    const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
    return (
      <a
        className={className}
        href={getPathname({ href: link.href, locale })}
        aria-label={ariaLabel}
      >
        {content}
      </a>
    );
  }

  // The browser reads the address of the link after the handlers of the click, so the new one opens at once.
  const pointToDevice = ({ currentTarget }: MouseEvent<HTMLAnchorElement>) => {
    if (link.desktopHref !== undefined && isComputer(window.navigator)) {
      currentTarget.href = link.desktopHref;
    }
  };

  return (
    <a
      className={className}
      href={link.href}
      aria-label={ariaLabel}
      onClick={(event) => {
        pointToDevice(event);
        trackLead(link.channel, location);
      }}
      onAuxClick={pointToDevice}
      {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {content}
    </a>
  );
}
