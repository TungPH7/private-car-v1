import { type ContactChannel } from '../api/contact-settings';

// The links of the contact channels for "Thử mở" (ADM-SET03.2, AC22 of PCAR-152): a copy of contact-links.ts and
// is-computer.ts of the web, so the admin opens the very link a visitor gets ("Link của từng app" of the plan). The
// tests of both apps read the same examples, e2e/contract/contact-examples.json. Each value only fills the fixed
// pattern of its channel, once its format is checked.

/** A number: the digits of E.164 with no "+", 7 to 15 of them. */
const NUMBER_PATTERN = /^[1-9][0-9]{6,14}$/;
/** An account ID: letters, digits, ".", "_" and "-", 1 to 64 of them. */
const ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

/** The channels whose value is a phone number; the others have an ID. */
const NUMBER_CHANNELS: ReadonlySet<ContactChannel> = new Set(['whatsapp', 'zalo', 'phone']);

/** Zalo writes a Vietnamese number with a 0 in place of the country code; the code of any other country stays. */
const VIETNAM_COUNTRY_CODE = /^84/;

/** The user agents of phones and tablets. */
const MOBILE_USER_AGENT = /Android|iPhone|iPad|iPod|Mobile/i;
const MAC_USER_AGENT = 'Macintosh';

export type Device = Pick<Navigator, 'userAgent' | 'maxTouchPoints'>;

/** Whether the device is a computer. An iPad says it is a Mac, and no Mac has a touch screen. */
function isComputer({ userAgent, maxTouchPoints }: Device): boolean {
  if (MOBILE_USER_AGENT.test(userAgent)) return false;
  return !(userAgent.includes(MAC_USER_AGENT) && maxTouchPoints > 1);
}

export function isNumberChannel(channel: ContactChannel): boolean {
  return NUMBER_CHANNELS.has(channel);
}

/** Whether a value, with no space around it, has the format of its channel. */
export function isChannelValue(channel: ContactChannel, value: string): boolean {
  return (isNumberChannel(channel) ? NUMBER_PATTERN : ID_PATTERN).test(value);
}

const withText = (href: string, text: string) => (text === '' ? href : `${href}?text=${text}`);

/** The link of a channel, with the message already encoded, or empty for none; null for WeChat, which has no link. */
const LINKS: Record<
  ContactChannel,
  ((value: string, text: string, device: Device) => string) | null
> = {
  whatsapp: (number, text) => withText(`https://wa.me/${number}`, text),
  zalo: (number) => `https://zalo.me/${number.replace(VIETNAM_COUNTRY_CODE, '0')}`,
  messenger: (id, text) => withText(`https://m.me/${id}`, text),
  kakaotalk: (id) => `https://pf.kakao.com/${id}/chat`,
  // LINE takes a message on a phone or a tablet only; a computer opens the page of the account, with a QR code to scan.
  line: (id, text, device) =>
    text === '' || isComputer(device)
      ? `https://line.me/R/ti/p/%40${id}`
      : `https://line.me/R/oaMessage/%40${id}/?${text}`,
  wechat: null,
  phone: (number) => `tel:+${number}`,
};

/**
 * The link the web opens on this device for the value typed, with the message where the app takes one: null for a value
 * the form would refuse, and for WeChat, whose app opens no chat from a link.
 */
export function tryLinkOf(
  channel: ContactChannel,
  value: string,
  message: string,
  device: Device,
): string | null {
  const toLink = LINKS[channel];
  const trimmed = value.trim();
  if (toLink === null || !isChannelValue(channel, trimmed)) return null;
  return toLink(trimmed, encodeURIComponent(message.trim()), device);
}
