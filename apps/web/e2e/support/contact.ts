import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type APIRequestContext, expect } from '@playwright/test';

import { htmlOf } from './html';

// The links of the contact channels as the plan of Epic PCAR-152 gives them ("Link của từng app"), for the specs that
// read the configuration of the api. The examples are the contract the tests of the web, the admin and the api share.

export type Channel = 'whatsapp' | 'kakaotalk' | 'line' | 'wechat' | 'zalo' | 'messenger' | 'phone';

/** What the specs read of `GET /api/v1/site-settings`. */
export interface ContactSettings {
  brandName: string;
  contactChannels: Partial<Record<Channel, string>>;
  /** The message written in advance in each language, with `{brand}` in it. */
  openingMessages?: Partial<Record<string, string>>;
}

/** The names of the seven channels in English, in the order of the footer and of the calls to action. */
export const CHANNEL_NAMES = [
  'WhatsApp',
  'KakaoTalk',
  'LINE',
  'WeChat',
  'Zalo',
  'Messenger',
  'Call',
] as const;

/** The same in the contact bar of /en: the app most guests of the language use comes first (AC16). */
export const CONTACT_BAR_NAMES_EN = [
  'WhatsApp',
  'Messenger',
  'KakaoTalk',
  'LINE',
  'WeChat',
  'Zalo',
  'Call',
] as const;

const withText = (href: string, message: string | undefined) =>
  message === undefined ? href : `${href}?text=${encodeURIComponent(message)}`;

/** The channel, its name in English, and its link on a page of a language, in the order of the footer. */
const CHANNELS: readonly [
  Channel,
  (typeof CHANNEL_NAMES)[number],
  (value: string, locale: string, message: string | undefined) => string,
][] = [
  ['whatsapp', 'WhatsApp', (number, _, message) => withText(`https://wa.me/${number}`, message)],
  ['kakaotalk', 'KakaoTalk', (id) => `https://pf.kakao.com/${id}/chat`],
  [
    'line',
    'LINE',
    (id, _, message) =>
      message === undefined
        ? `https://line.me/R/ti/p/%40${id}`
        : `https://line.me/R/oaMessage/%40${id}/?${encodeURIComponent(message)}`,
  ],
  ['wechat', 'WeChat', (_, locale) => `/${locale}/contact`],
  ['zalo', 'Zalo', (number) => `https://zalo.me/${number.replace(/^84/, '0')}`],
  ['messenger', 'Messenger', (id, _, message) => withText(`https://m.me/${id}`, message)],
  ['phone', 'Call', (number) => `tel:+${number}`],
];

/** The message written in advance of a page about no route and no tour, or undefined with an older api. */
export function openingMessageOf(settings: ContactSettings, locale: string): string | undefined {
  return settings.openingMessages?.[locale]?.replaceAll('{brand}', settings.brandName);
}

/** The name in English and the link of each channel with a value, as the footer of a language shows them. */
export function channelLinksOf(settings: ContactSettings, locale: string): [string, string][] {
  const message = openingMessageOf(settings, locale);
  return CHANNELS.flatMap(([channel, name, toHref]) => {
    const value = settings.contactChannels[channel];
    return value ? [[name, toHref(value, locale, message)] as [string, string]] : [];
  });
}

interface LinkExample {
  name: string;
  message?: string;
  href: string;
  desktopHref?: string;
}

const EXAMPLES = JSON.parse(
  readFileSync(join(__dirname, '../../../../e2e/contract/contact-examples.json'), 'utf8'),
) as { links: LinkExample[] };

/** An example of the contract by its name, such as "WhatsApp with the message in ko". */
export function linkExample(name: string): LinkExample {
  const example = EXAMPLES.links.find((link) => link.name === name);
  if (!example) throw new Error(`no example "${name}" in e2e/contract/contact-examples.json`);
  return example;
}

/** The WhatsApp number of the seed of the api (R__seed_dev_contact_channels.sql). */
export const WHATSAPP_NUMBER = '15555550100';

/**
 * Waits until the web shows the channels of the seed: it may ask before the api is up, and then shows its defaults, with
 * no channel, for 60 seconds at most (NFR6 of PCAR-8).
 */
export async function waitForChannels({ request }: { request: APIRequestContext }): Promise<void> {
  await expect
    .poll(async () => (await htmlOf(request, '/en/contact')).html, {
      timeout: 90_000,
      intervals: [1_000, 5_000],
    })
    .toContain(`https://wa.me/${WHATSAPP_NUMBER}`);
}
