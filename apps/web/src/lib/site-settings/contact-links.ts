// A type import: the client loads this file (the footer and the mobile menu), and the schema file runs Zod, which is
// server-only in the web. Under `verbatimModuleSyntax`, `import { type … }` would still run that file.
import type {
  ContactChannel,
  ContactChannelValues,
} from '~/lib/site-settings/site-settings-schema';

/**
 * The links of the contact channels (NFR11 of PCAR-8, "Kênh liên hệ" of the Architecture Decisions of its plan). Each
 * link follows the fixed pattern of its channel, and the value from the configuration only fills the pattern once its
 * format is checked here, so a URL never comes whole from the configuration. A malformed value drops its channel, as
 * an empty one does (AC31). F05 reviews the patterns of KakaoTalk and LINE once there are real accounts.
 */

/** A number: the digits of E.164 with no "+", 7 to 15 of them (the CHECK of `app.site_settings`). */
const NUMBER_PATTERN = /^[1-9][0-9]{6,14}$/;
/** An account ID: letters, digits, ".", "_" and "-", 1 to 64 of them. */
const ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

interface ChannelRule {
  readonly pattern: RegExp;
  readonly toHref: (value: string) => string;
  /** A chat app opens in a new tab; a call stays on the page. */
  readonly external: boolean;
}

const CHANNEL_RULES: Readonly<Record<ContactChannel, ChannelRule>> = {
  whatsapp: {
    pattern: NUMBER_PATTERN,
    toHref: (number) => `https://wa.me/${number}`,
    external: true,
  },
  kakaotalk: { pattern: ID_PATTERN, toHref: (id) => `https://pf.kakao.com/${id}`, external: true },
  line: { pattern: ID_PATTERN, toHref: (id) => `https://line.me/R/ti/p/@${id}`, external: true },
  zalo: {
    pattern: NUMBER_PATTERN,
    toHref: (number) => `https://zalo.me/${number}`,
    external: true,
  },
  messenger: { pattern: ID_PATTERN, toHref: (id) => `https://m.me/${id}`, external: true },
  phone: { pattern: NUMBER_PATTERN, toHref: (number) => `tel:+${number}`, external: false },
};

/** The order of the buttons of USR-HOME01.15: WhatsApp, KakaoTalk, LINE, Zalo, Messenger, Call. */
export const contactChannelOrder: readonly ContactChannel[] = [
  'whatsapp',
  'kakaotalk',
  'line',
  'zalo',
  'messenger',
  'phone',
];

/**
 * The names of the chat apps, proper names kept in every language (SEO section of the SPEC of PCAR-8). The call button
 * has no proper name: its label is the message `ContactChannel.phone` of each language.
 */
export const chatAppNames: Readonly<Record<Exclude<ContactChannel, 'phone'>, string>> = {
  whatsapp: 'WhatsApp',
  kakaotalk: 'KakaoTalk',
  line: 'LINE',
  zalo: 'Zalo',
  messenger: 'Messenger',
};

export interface ContactLink {
  readonly channel: ContactChannel;
  readonly href: string;
  readonly external: boolean;
}

/** The value of a channel when it has the format of that channel, or undefined. */
function validValueOf(channels: ContactChannelValues, channel: ContactChannel): string | undefined {
  const value = channels[channel];
  return value !== undefined && CHANNEL_RULES[channel].pattern.test(value) ? value : undefined;
}

/** The link of every channel with a well-formed value, in the order of the design. */
export function buildContactLinks(channels: ContactChannelValues): ContactLink[] {
  return contactChannelOrder.flatMap((channel) => {
    const value = validValueOf(channels, channel);
    if (value === undefined) return [];
    const rule = CHANNEL_RULES[channel];
    return [{ channel, href: rule.toHref(value), external: rule.external }];
  });
}

/** The phone number in E.164 form, for the `telephone` of JSON-LD, when the phone channel is well formed (AC31). */
export function telephoneOf(channels: ContactChannelValues): string | undefined {
  const number = validValueOf(channels, 'phone');
  return number === undefined ? undefined : `+${number}`;
}
