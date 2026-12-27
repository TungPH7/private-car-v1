// Type imports: the client loads this file (the footer and the mobile menu), and the schema file runs Zod, which is
// server-only in the web. Under `verbatimModuleSyntax`, `import { type … }` would still run that file.
import type {
  ContactChannel,
  ContactChannelValues,
} from '~/lib/site-settings/site-settings-schema';

import { type Locale } from '~/config/i18n';

/**
 * The links of the contact channels ("Link của từng app" of the plan of PCAR-152, NFR9 of its SPEC, NFR11 of PCAR-8).
 * Each link follows the fixed pattern of its channel, and the value from the configuration only fills the pattern once
 * its format is checked here, so a URL never comes whole from the configuration. A malformed value drops its channel, as
 * an empty one does (AC31 of PCAR-8). The patterns are the ones of `e2e/contract/contact-examples.json`, which the admin
 * shares.
 */

/** A number: the digits of E.164 with no "+", 7 to 15 of them. */
const NUMBER_PATTERN = /^[1-9][0-9]{6,14}$/;
/** An account ID: letters, digits, ".", "_" and "-", 1 to 64 of them. */
const ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

/** The page of the web that shows the ID and the QR code of WeChat, whose app opens no chat from a link. */
export const WECHAT_HREF = '/contact';

/** Zalo writes a Vietnamese number with a 0 in place of the country code; the code of any other country stays. */
const VIETNAM_COUNTRY_CODE = /^84/;

interface ChannelRule {
  readonly pattern: RegExp;
  /** The link of a value, with the message written in advance, already encoded, when the app takes one. */
  readonly toHref: (value: string, encodedMessage?: string) => string;
}

/** The page of a LINE account, with a QR code to scan: what LINE has for a computer, and for no message. */
const lineAccountHref = (id: string) => `https://line.me/R/ti/p/%40${id}`;

const withText = (href: string, encodedMessage?: string) =>
  encodedMessage === undefined ? href : `${href}?text=${encodedMessage}`;

const CHANNEL_RULES: Readonly<Record<ContactChannel, ChannelRule>> = {
  whatsapp: {
    pattern: NUMBER_PATTERN,
    toHref: (number, message) => withText(`https://wa.me/${number}`, message),
  },
  kakaotalk: { pattern: ID_PATTERN, toHref: (id) => `https://pf.kakao.com/${id}/chat` },
  line: {
    pattern: ID_PATTERN,
    toHref: (id, message) =>
      message === undefined
        ? lineAccountHref(id)
        : `https://line.me/R/oaMessage/%40${id}/?${message}`,
  },
  wechat: { pattern: ID_PATTERN, toHref: () => WECHAT_HREF },
  zalo: {
    pattern: NUMBER_PATTERN,
    toHref: (number) => `https://zalo.me/${number.replace(VIETNAM_COUNTRY_CODE, '0')}`,
  },
  messenger: {
    pattern: ID_PATTERN,
    toHref: (id, message) => withText(`https://m.me/${id}`, message),
  },
  phone: { pattern: NUMBER_PATTERN, toHref: (number) => `tel:+${number}` },
};

/** The channels that open in a new tab: every chat app but WeChat, a page of the web; a call stays on the page. */
const isExternal = (channel: ContactChannel) => channel !== 'phone' && channel !== 'wechat';

/** The order of the footer, of the calls to action and of "Book by chat" (USR-HOME01.15, USR-ROUT02.12, .19). */
export const contactChannelOrder: readonly ContactChannel[] = [
  'whatsapp',
  'kakaotalk',
  'line',
  'wechat',
  'zalo',
  'messenger',
  'phone',
];

/** The order of the cards of the Contact page (USR-INFO02.4): WeChat last, on a row of its own. */
export const contactPageChannelOrder: readonly ContactChannel[] = [
  'whatsapp',
  'zalo',
  'messenger',
  'kakaotalk',
  'line',
  'phone',
  'wechat',
];

/** The order where the first app is the suggested one: the app most guests of the language use comes first. */
const CHANNEL_ORDER_BY_LOCALE: Readonly<Record<Locale, readonly ContactChannel[]>> = {
  en: ['whatsapp', 'messenger', 'kakaotalk', 'line', 'wechat', 'zalo', 'phone'],
  vi: ['zalo', 'messenger', 'whatsapp', 'kakaotalk', 'line', 'wechat', 'phone'],
  ko: ['kakaotalk', 'whatsapp', 'line', 'messenger', 'wechat', 'zalo', 'phone'],
  zh: ['wechat', 'whatsapp', 'line', 'messenger', 'kakaotalk', 'zalo', 'phone'],
  ja: ['line', 'whatsapp', 'messenger', 'kakaotalk', 'wechat', 'zalo', 'phone'],
  fr: ['whatsapp', 'messenger', 'kakaotalk', 'line', 'wechat', 'zalo', 'phone'],
};

/** The order of the contact bar on a page of a language (AC16, USR-ROUT02.21, USR-TRIP02.25). */
export function channelOrderOf(locale: Locale): readonly ContactChannel[] {
  return CHANNEL_ORDER_BY_LOCALE[locale];
}

/**
 * The names of the chat apps, proper names kept in every language (SEO section of the SPEC of PCAR-8). The call button
 * has no proper name: its label is the message `ContactChannel.phone` of each language.
 */
export const chatAppNames: Readonly<Record<Exclude<ContactChannel, 'phone'>, string>> = {
  whatsapp: 'WhatsApp',
  kakaotalk: 'KakaoTalk',
  line: 'LINE',
  wechat: 'WeChat',
  zalo: 'Zalo',
  messenger: 'Messenger',
};

export interface ContactLink {
  readonly channel: ContactChannel;
  /** The link in the HTML; for WeChat, the path of a page of the web, without the language prefix. */
  readonly href: string;
  /** Opens in a new tab. */
  readonly external: boolean;
  /** The link a click opens on a computer in place of `href`: LINE takes a message on a phone only (AC14). */
  readonly desktopHref?: string;
}

export interface ContactLinkOptions {
  /** The message written in advance, for the apps that take one: WhatsApp, Messenger, LINE. None opens an empty chat. */
  readonly message?: string | undefined;
  /** The order of the links; the one of the footer when left out. */
  readonly order?: readonly ContactChannel[] | undefined;
}

/** The value of a channel when it has the format of that channel, or undefined. */
export function validChannelValue(
  channels: ContactChannelValues,
  channel: ContactChannel,
): string | undefined {
  const value = channels[channel];
  return value !== undefined && CHANNEL_RULES[channel].pattern.test(value) ? value : undefined;
}

/** The channels with a well-formed value, the ones that show: no other value goes to the browser (AC31 of PCAR-8). */
export function validChannelsOf(channels: ContactChannelValues): ContactChannelValues {
  return Object.fromEntries(
    contactChannelOrder.flatMap((channel) => {
      const value = validChannelValue(channels, channel);
      return value === undefined ? [] : [[channel, value]];
    }),
  );
}

/** The link of every channel with a well-formed value, in the order asked for. */
export function buildContactLinks(
  channels: ContactChannelValues,
  { message, order = contactChannelOrder }: ContactLinkOptions = {},
): ContactLink[] {
  const encodedMessage = message === undefined ? undefined : encodeURIComponent(message);
  return order.flatMap((channel) => {
    const value = validChannelValue(channels, channel);
    if (value === undefined) return [];
    return [
      {
        channel,
        href: CHANNEL_RULES[channel].toHref(value, encodedMessage),
        external: isExternal(channel),
        ...(channel === 'line' && encodedMessage !== undefined
          ? { desktopHref: lineAccountHref(value) }
          : {}),
      },
    ];
  });
}

/** The phone number in E.164 form, for the `telephone` of JSON-LD, when the phone channel is well formed (AC31). */
export function telephoneOf(channels: ContactChannelValues): string | undefined {
  const number = validChannelValue(channels, 'phone');
  return number === undefined ? undefined : `+${number}`;
}
