// A type import: the client loads this file, and the schema file runs Zod, which is server-only in the web.
import type { VehicleType } from '~/lib/routes/route-schema';
import type { Messages } from 'next-intl';

import { type Locale } from '~/config/i18n';
import { type Translate } from '~/features/message-bar/model/build-message';
import {
  formatTripDate,
  parseTripDate,
  type TripDate,
} from '~/features/trip-booking/model/trip-date';

/**
 * The two messages written in advance of the WhatsApp forms of Epic PCAR-104, one for a tour (USR-TRIP02.20) and one for
 * an hourly package (USR-TRIP03.20): the lines of the table "Chuỗi của hai tin" of the SPEC in the language of the page,
 * then, on every page but /en, one summary line in English for the owner (AC6, AC12). An empty date keeps its line, empty
 * after the colon, and leaves the summary (AC7). No price and no link of the site. Pure functions: the strings come in
 * through `TripMessageText`, so no React and no I/O here.
 */

/** The strings of the English summary line: `TripBooking.summary`, which only en.json has. */
export type TripSummaryMessages = Messages['TripBooking']['summary'];

/** The keys of a tree of messages that holds the names of the cars under `carName`. */
type KeyOf<Tree> = Exclude<keyof Tree & string, 'carName'> | `carName.${VehicleType}`;

/** The keys of the lines of the message, in the language of the page (`TripBooking.message` of the messages). */
export type TripLineKey = KeyOf<Messages['TripBooking']['message']>;

/** The keys of the English summary line. */
export type TripSummaryKey = KeyOf<TripSummaryMessages>;

/** What the guest books: the tour of the page, or the package they chose. */
export type TripSubject =
  | {
      readonly kind: 'tour';
      /** The name in the language of the page. */
      readonly name: string;
      /** The name of the published English translation, or `null` with none. */
      readonly nameEn: string | null;
    }
  | { readonly kind: 'package'; readonly hours: number; readonly km: number };

/**
 * What a form can book. The page of a tour gives its form one option, the tour (USR-TRIP02.15); the page of the hourly
 * car hire gives one per package, for the field Package (USR-TRIP03.15).
 */
export interface TripOption {
  readonly subject: TripSubject;
  /** The cars with a price, in the order of the field Car: the 4-seat car before the 7-seat car. At least one. */
  readonly vehicleTypes: readonly VehicleType[];
}

/** The trip as the guest filled the form. */
export interface TripBookingRequest {
  readonly subject: TripSubject;
  /** The value of `<input type="date">`; empty when the guest left it so. */
  readonly date: string;
  /** 1 to 20. */
  readonly passengers: number;
  readonly vehicleType: VehicleType;
}

/** The words of the message on a page. */
export interface TripMessageText {
  /** The language of the page, which writes the date of its line. */
  readonly locale: Locale;
  /** The brand name of the configuration. */
  readonly brand: string;
  /** The lines of the message in the language of the page. */
  readonly line: Translate<TripLineKey>;
  /** The English summary line; none on /en, where the whole message is English already. */
  readonly summary?: Translate<TripSummaryKey> | undefined;
}

/** Between the parts of the English summary: tour or package, date, passengers, car. */
const SUMMARY_SEPARATOR = ', ';

/** One line after another, as WhatsApp shows them. */
const LINE_BREAK = '\n';

/** The first two lines: the greeting, and what the guest books. */
function openingLines({ line, brand }: TripMessageText, subject: TripSubject): string[] {
  return subject.kind === 'tour'
    ? [line('tourGreeting', { brand }), line('tour', { tour: subject.name })]
    : [
        line('packageGreeting', { brand }),
        line('package', { hours: subject.hours, km: subject.km }),
      ];
}

/** The English summary: the tour or the package, the date when the guest gave one, the passengers and the car. */
function summaryLine(
  summary: Translate<TripSummaryKey>,
  { subject, passengers, vehicleType }: TripBookingRequest,
  date: TripDate | null,
): string {
  const details = [
    subject.kind === 'tour'
      ? (subject.nameEn ?? subject.name)
      : summary('package', { hours: subject.hours, km: subject.km }),
    ...(date ? [formatTripDate(date, 'en')] : []),
    summary('passengers', { count: passengers }),
    summary(`carName.${vehicleType}`),
  ].join(SUMMARY_SEPARATOR);
  return summary(subject.kind === 'tour' ? 'tourRequest' : 'packageRequest', { details });
}

/** The whole message of a trip, one line per row of the table of the SPEC. */
export function buildTripMessage(request: TripBookingRequest, text: TripMessageText): string {
  const { line, locale, summary } = text;
  const date = parseTripDate(request.date);
  const lines = [
    ...openingLines(text, request.subject),
    line('date', { date: date ? formatTripDate(date, locale) : '' }),
    line('passengers', { passengers: String(request.passengers) }),
    line('car', { car: line(`carName.${request.vehicleType}`) }),
  ];
  if (summary) lines.push(summaryLine(summary, request, date));
  return lines.join(LINE_BREAK);
}
