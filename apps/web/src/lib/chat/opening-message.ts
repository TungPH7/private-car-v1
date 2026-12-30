import 'server-only';

import { createTranslator, type useTranslations } from 'next-intl';

import { type Locale } from '~/config/i18n';
import { fillBrand } from '~/lib/markdown/fill-brand';
import { type PlaceRef, type VehicleType } from '~/lib/routes/route-schema';
import { type SiteSettings } from '~/lib/site-settings/site-settings-schema';

import enMessages from '../../../messages/en.json';

/**
 * The message written in advance for the chat buttons of a page ("Tin nhắn" of the plan of PCAR-152, AC14 of its SPEC):
 * the opening message of the admin in the language of the page, with the name of the brand in it. The page of a route
 * adds the two places, the page of a tour the tour, and "Ask for this car" the car (AC4 of PCAR-154); then, on every
 * page but /en, one line in English tells the owner the same. The WhatsApp forms keep a message of their own, with what the guest filled in. On the server only: the
 * client gets finished links. A language with no opening message, as with an older api, has no message at all, and the
 * buttons open an empty chat.
 */

/** The language of the line for the owner: on its own page, the whole message is in it already. */
const SUMMARY_LOCALE: Locale = 'en';

/** One line after another, as the chat apps show them. */
const LINE_BREAK = '\n';

/** The strings of the English line, which only en.json has. */
const english = createTranslator({ locale: SUMMARY_LOCALE, messages: enMessages });

type MessageSettings = Pick<SiteSettings, 'brandName' | 'openingMessages'>;

/** A route of the page, with the names of its places in the language of the page and in English. */
interface MessageRoute {
  readonly origin: Pick<PlaceRef, 'name' | 'nameEn'>;
  readonly destination: Pick<PlaceRef, 'name' | 'nameEn'>;
}

/** A tour of the page; `nameEn` is `null` when it has no English translation. */
interface MessageTour {
  readonly name: string;
  readonly nameEn: string | null;
}

/** The strings of `MessageBar.message`, in the language of the page. */
type RouteLines = ReturnType<typeof useTranslations<'MessageBar.message'>>;

/** The strings of `TripBooking.message`, in the language of the page. */
type TourLines = ReturnType<typeof useTranslations<'TripBooking.message'>>;

/** The message of a page that is about no route and no tour. */
export function openingMessage(settings: MessageSettings, locale: Locale): string | undefined {
  const message = settings.openingMessages[locale];
  return message === undefined ? undefined : fillBrand(message, settings.brandName);
}

/** The message of the page of a route. */
export function routeOpeningMessage(
  settings: MessageSettings,
  locale: Locale,
  { origin, destination }: MessageRoute,
  line: RouteLines,
): string | undefined {
  const message = openingMessage(settings, locale);
  if (message === undefined) return undefined;
  const lines = [
    message,
    line('from', { from: origin.name }),
    line('to', { to: destination.name }),
  ];
  if (locale !== SUMMARY_LOCALE) {
    const details = english('MessageBar.summary.route', {
      from: origin.nameEn,
      to: destination.nameEn,
    });
    lines.push(english('MessageBar.summary.request', { details }));
  }
  return lines.join(LINE_BREAK);
}

/** The message of the page of a tour. */
export function tourOpeningMessage(
  settings: MessageSettings,
  locale: Locale,
  { name, nameEn }: MessageTour,
  line: TourLines,
): string | undefined {
  const message = openingMessage(settings, locale);
  if (message === undefined) return undefined;
  const lines = [message, line('tour', { tour: name })];
  if (locale !== SUMMARY_LOCALE && nameEn !== null) {
    lines.push(english('TripBooking.summary.tourRequest', { details: nameEn }));
  }
  return lines.join(LINE_BREAK);
}

/** The message of the button "Ask for this car" (USR-FLT01.8): the car it stands beside. */
export function carOpeningMessage(
  settings: MessageSettings,
  locale: Locale,
  car: VehicleType,
  line: TourLines,
): string | undefined {
  const message = openingMessage(settings, locale);
  if (message === undefined) return undefined;
  const lines = [message, line('car', { car: line(`carName.${car}`) })];
  if (locale !== SUMMARY_LOCALE) {
    const details = english(`TripBooking.message.carName.${car}`);
    lines.push(english('MessageBar.summary.request', { details }));
  }
  return lines.join(LINE_BREAK);
}
