import type { Messages } from 'next-intl';

import { type Locale, localeSettings } from '~/config/i18n';
import {
  matchAirport,
  matchPlace,
  type MessagePlace,
} from '~/features/message-bar/model/match-airport';
import { parsePickupTime, type PickupTime } from '~/features/message-bar/model/pickup-time';

/**
 * The message written in advance of the message bar (USR-HOME01.29, story "Thanh nhắn WhatsApp ở trang chủ" of the
 * SPEC of PCAR-52, "Thanh nhắn tin" of the plan): the lines of the table of the SPEC in the language of the page, the
 * brand of the configuration in the greeting, then, on every page but /en, one summary line in English for the owner
 * (AC2, AC3). A field the guest left empty keeps its line, empty after the colon, and leaves the summary (AC6); From on
 * an airport adds the empty flight number right after the pickup time (AC5). No price and no link of the site. Pure
 * functions: the strings come in through `WhatsAppMessageText`, so no React and no I/O here.
 */

/** The keys of the lines of the message, in the language of the page (`MessageBar.message` of the messages). */
export type MessageLineKey = keyof Messages['MessageBar']['message'];

/** The strings of the English summary line: `MessageBar.summary`, which only en.json has. */
export type SummaryMessages = Messages['MessageBar']['summary'];

/** The keys of the English summary line. */
export type SummaryKey = keyof SummaryMessages;

/** A translation of next-intl for one namespace, narrowed to what the message needs. */
export type Translate<Key extends string> = (
  key: Key,
  values?: Record<string, string | number>,
) => string;

/** The trip as the guest filled the bar. */
export interface WhatsAppTrip {
  readonly from: string;
  readonly to: string;
  /** The value of `<input type="datetime-local">`, Vietnam time; empty when the guest left it so. */
  readonly pickupTime: string;
  /** 1 to 20. */
  readonly passengers: number;
}

/** The words of the message on a page. */
export interface WhatsAppMessageText {
  /** The language of the page, which writes the pickup time of its lines. */
  readonly locale: Locale;
  /** The brand name of the configuration. */
  readonly brand: string;
  /** The lines of the message in the language of the page. */
  readonly line: Translate<MessageLineKey>;
  /** The English summary line; none on /en, where the whole message is English already (AC3). */
  readonly summary?: Translate<SummaryKey> | undefined;
}

/**
 * The months in English, fixed: Intl writes a date differently from one browser or ICU version to another, such as a
 * comma after the year, and AC2 compares the message word for word (plan, "Thời gian đón trong tin").
 */
export const ENGLISH_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** Between the parts of the English summary: route, pickup time, passengers. */
const SUMMARY_SEPARATOR = ', ';

/** One line after another, as WhatsApp shows them. */
const LINE_BREAK = '\n';

const twoDigits = (value: number) => String(value).padStart(2, '0');

const clock = (pickup: PickupTime) => `${twoDigits(pickup.hour)}:${twoDigits(pickup.minute)}`;

/** The languages whose pickup time is written by hand, so it is the same in every browser (AC2, AC3). */
const HAND_WRITTEN_PICKUP: Partial<Record<Locale, (pickup: PickupTime) => string>> = {
  vi: (pickup) =>
    `${twoDigits(pickup.day)}/${twoDigits(pickup.month)}/${pickup.year} ${clock(pickup)}`,
  en: (pickup) =>
    `${pickup.day} ${ENGLISH_MONTHS[pickup.month - 1] ?? ''} ${pickup.year} ${clock(pickup)}`,
};

/**
 * The other languages through Intl, on a 24-hour clock. The numbers of the field become a date in UTC and are written in
 * UTC, so the time is the one the guest chose, whatever the time zone of the device; no time zone is written.
 */
const INTL_PICKUP_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
};

/** The pickup time as the language writes a date and a time, with no time zone. */
export function formatPickupTime(pickup: PickupTime, locale: Locale): string {
  const handWritten = HAND_WRITTEN_PICKUP[locale];
  if (handWritten) return handWritten(pickup);
  const date = new Date(
    Date.UTC(pickup.year, pickup.month - 1, pickup.day, pickup.hour, pickup.minute),
  );
  return new Intl.DateTimeFormat(localeSettings[locale].languageTag, INTL_PICKUP_OPTIONS).format(
    date,
  );
}

/** The English summary: the route, the pickup time and the passengers, each part only when the guest gave it. */
function summaryLine(
  summary: Translate<SummaryKey>,
  trip: WhatsAppTrip,
  places: readonly MessagePlace[],
  pickup: PickupTime | null,
): string {
  // The English name of a place of the list; what the guest typed, word for word, for any other.
  const english = (text: string) => matchPlace(text, places)?.nameEn ?? text;
  const from = english(trip.from);
  const to = english(trip.to);
  const parts: string[] = [];
  if (from && to) parts.push(summary('route', { from, to }));
  else if (from) parts.push(summary('routeFrom', { from }));
  else if (to) parts.push(summary('routeTo', { to }));
  if (pickup) parts.push(formatPickupTime(pickup, 'en'));
  parts.push(summary('passengers', { count: trip.passengers }));
  return summary('request', { details: parts.join(SUMMARY_SEPARATOR) });
}

/** The whole message of a trip, one line per row of the table of the SPEC. */
export function buildWhatsAppMessage(
  trip: WhatsAppTrip,
  places: readonly MessagePlace[],
  text: WhatsAppMessageText,
): string {
  const typed: WhatsAppTrip = { ...trip, from: trip.from.trim(), to: trip.to.trim() };
  const pickup = parsePickupTime(trip.pickupTime);
  const { line } = text;
  const lines = [
    line('greeting', { brand: text.brand }),
    line('from', { from: typed.from }),
    line('to', { to: typed.to }),
    line('pickupTime', { pickup: pickup ? formatPickupTime(pickup, text.locale) : '' }),
    ...(matchAirport(typed.from, places) ? [line('flightNumber')] : []),
    line('passengers', { passengers: String(typed.passengers) }),
  ];
  if (text.summary) lines.push(summaryLine(text.summary, typed, places, pickup));
  return lines.join(LINE_BREAK);
}

/**
 * The link that opens WhatsApp with the message (NFR12): the link of the configuration, https://wa.me/<number>, whose
 * number is checked, and the message, encoded, as its only parameter, so what the guest typed stays inside `text`.
 */
export function whatsAppMessageUrl(whatsAppHref: string, message: string): string {
  return `${whatsAppHref}?text=${encodeURIComponent(message)}`;
}
