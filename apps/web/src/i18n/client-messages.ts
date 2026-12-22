import type { Messages } from 'next-intl';

/**
 * The namespaces of `messages/*.json` that the client components read. The layout gives the browser these alone: what
 * the provider gets sits in the HTML of every page, while the rest is text the server has already rendered. Add a
 * namespace here when a client component starts to read it; client-messages.test.ts fails until the list is right.
 */
export const CLIENT_NAMESPACES = [
  'ContactChannel',
  'Error',
  'Header',
  'LanguageSwitcher',
  'MessageBar',
  'Theme',
] as const satisfies readonly (keyof Messages)[];

/** The messages of the browser, for `NextIntlClientProvider`: the namespaces of {@link CLIENT_NAMESPACES}. */
export function pickClientMessages(
  messages: Messages,
): Pick<Messages, (typeof CLIENT_NAMESPACES)[number]> {
  const { ContactChannel, Error, Header, LanguageSwitcher, MessageBar, Theme } = messages;
  return { ContactChannel, Error, Header, LanguageSwitcher, MessageBar, Theme };
}
