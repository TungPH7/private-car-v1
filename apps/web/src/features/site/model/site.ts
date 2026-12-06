import { type ContactLink } from '~/lib/site-settings/contact-links';

/**
 * Pure logic of the `site` feature: no React, no I/O, so it is tested without rendering.
 */

/**
 * The copyright line of the footer (USR-HOME01.19): the sign, the year, then the brand name of the configuration
 * (AC30). It has no word to translate, so it is the same in every language.
 */
export function buildCopyrightNotice(brandName: string, year: number): string {
  return `© ${year} ${brandName}`;
}

/** The two parts of the wordmark: the words before the last one, and the last word, in the accent colour. */
export interface WordmarkParts {
  /** Every word but the last, with the space before the last word; empty for a name of one word. */
  readonly lead: string;
  readonly accent: string;
}

/**
 * Splits the brand name of the configuration for the wordmark `ld-wordmark` of the design system: its last word takes
 * `ld-wordmark__accent`, so the wordmark follows any brand name with no change of code.
 */
export function splitWordmark(brandName: string): WordmarkParts {
  const words = brandName.trim().split(/\s+/);
  const accent = words.pop() ?? '';
  return { lead: words.length > 0 ? `${words.join(' ')} ` : '', accent };
}

/**
 * The link of "Chat with us" in the header and the mobile menu (USR-HOME01.6): WhatsApp, the main channel, when it has
 * a well-formed value; otherwise nothing, and the button does not show (AC4, AC31).
 */
export function findChatWithUsLink(links: readonly ContactLink[]): ContactLink | undefined {
  return links.find((link) => link.channel === 'whatsapp');
}
