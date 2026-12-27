import type { ContactChannel } from '~/lib/site-settings/site-settings-schema';

/** A Vietnamese number: the country code, then the nine digits people write in groups of three. */
const VIETNAM_NUMBER = /^84(\d{3})(\d{3})(\d{3})$/;

function numberText(number: string): string {
  const groups = VIETNAM_NUMBER.exec(number)?.slice(1);
  return groups ? `+84 ${groups.join(' ')}` : `+${number}`;
}

/**
 * The number or the ID of a channel as its card on the Contact page shows it (USR-INFO02.4), so a guest can also type
 * it into the app: a number with its country code, the address of a Messenger page, a LINE ID with the "@" of an
 * official account.
 */
export function channelText(channel: ContactChannel, value: string): string {
  switch (channel) {
    case 'whatsapp':
    case 'zalo':
    case 'phone':
      return numberText(value);
    case 'messenger':
      return `m.me/${value}`;
    case 'line':
      return `@${value}`;
    case 'kakaotalk':
    case 'wechat':
      return value;
  }
}
