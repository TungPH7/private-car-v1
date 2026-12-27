import { CONTACT_HREF, infoPageHref, type InfoPageName } from '~/lib/info-pages/info-page-schema';

/** A link of the footer to an information page: only a page that exists has one (AC4 of Epic PCAR-152). */
export interface HelpLink {
  /** The key of its text among the names of the pages, `InfoPages.name` of the messages. */
  readonly key: InfoPageName | 'contact';
  /** The path of its page, without the language prefix. */
  readonly pathname: string;
}

/**
 * The column "Help" (USR-HOME01.18). Its order, once every page is there: About us, How booking works, FAQ, Cancellation
 * policy, Contact; each Story adds the line of its own page.
 */
export const HELP_LINKS: readonly HelpLink[] = [
  { key: 'about', pathname: infoPageHref('about') },
  { key: 'how-booking-works', pathname: infoPageHref('how-booking-works') },
  { key: 'faq', pathname: infoPageHref('faq') },
  { key: 'cancellation-policy', pathname: infoPageHref('cancellation-policy') },
  { key: 'contact', pathname: CONTACT_HREF },
];

/** The legal links of the last row (USR-HOME01.21). */
export const LEGAL_LINKS: readonly HelpLink[] = [
  { key: 'privacy-policy', pathname: infoPageHref('privacy-policy') },
  { key: 'terms', pathname: infoPageHref('terms') },
];
