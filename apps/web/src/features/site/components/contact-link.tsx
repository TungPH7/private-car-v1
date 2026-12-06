import { useTranslations } from 'next-intl';

import {
  chatAppNames,
  type ContactLink as ContactLinkModel,
} from '~/lib/site-settings/contact-links';

interface ContactLinkProps {
  link: ContactLinkModel;
}

/** The stroke icons of the design (USR-HOME01.15): a chat bubble for the apps, a handset for a call. */
const CHAT_ICON_PATH = 'M20 11.5a8 8 0 0 1-11.8 7l-4.2 1.3 1.3-4A8 8 0 1 1 20 11.5z';
const PHONE_ICON_PATH =
  'M5 4h3.5l1.5 4-2 1.3a10 10 0 0 0 4.7 4.7L14 12l4 1.5V17a2 2 0 0 1-2 2A13 13 0 0 1 3 6a2 2 0 0 1 2-2z';

/**
 * The button of one contact channel, `ld-chat__btn` of the design system, for the footer, the header and the mobile
 * menu. The link comes from `buildContactLinks()`, which has already dropped a channel with no value or a malformed
 * one (AC31, NFR11). A chat app opens in a new tab; a call stays on the page.
 */
export function ContactLink({ link }: ContactLinkProps) {
  const t = useTranslations('ContactChannel');
  const label = link.channel === 'phone' ? t('phone') : chatAppNames[link.channel];

  return (
    <a
      className="ld-chat__btn"
      href={link.href}
      {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      <span className={`ld-chat__dot ld-chat__dot--${link.channel}`}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={link.channel === 'phone' ? PHONE_ICON_PATH : CHAT_ICON_PATH} />
        </svg>
      </span>
      {label}
    </a>
  );
}
