// A type import: the client loads this file (the contact links), and the schema file runs Zod, which is server-only in
// the web. Under `verbatimModuleSyntax`, `import { type … }` would still run that file.
import type { ContactChannel } from '~/lib/site-settings/site-settings-schema';

import { googleTag, type GoogleTag } from './gtag';

/**
 * The event of a contact (AC36, NFR20 of PCAR-8): a click on a contact channel sends `generate_lead` to GA4 and Google
 * Ads, with the channel and the place of the click. It carries no phone number, name or message, only these two codes.
 * The link opens at once: the event goes into the data layer of gtag.js, which sends it in the background.
 */

/** The recommended event of GA4 for a lead, which Google Ads takes as a conversion from GA4 (product.md of PCAR-8). */
export const LEAD_EVENT = 'generate_lead';

/** The channel of a contact: one of the contact channels of the site. */
export type LeadSource = ContactChannel;

/**
 * Where the visitor clicked: "Chat with us" of the header, the mobile menu, or the chat buttons of the footer; on the
 * home page, the button "Message on WhatsApp" of the message bar (`message_bar`, USR-HOME01.29); on the list of routes, the chat buttons of the state with no route (`routes_empty`, USR-ROUT01.12) and of the call to action
 * under the cards (`routes_cta`, USR-ROUT01.13); on a route page, the chat buttons beside the prices (`route_prices`,
 * USR-ROUT02.12), of the call to action at its end (`route_cta`, USR-ROUT02.19) and of the contact bar fixed at the
 * bottom of the screen (`route_contact_bar`, USR-ROUT02.21), as the plan of PCAR-52 names them ("`lead_location` mới");
 * on the list of day trips, the chat buttons of the state with no tour (`day_trips_empty`, USR-TRIP01.12) and of the
 * call to action under the cards (`day_trips_cta`, USR-TRIP01.13); on the page of a tour, the button "Message on
 * WhatsApp" of its form (`day_trip_form`, USR-TRIP02.20), and the chat buttons of the call to action at its end
 * (`day_trip_cta`, USR-TRIP02.23) and of the contact bar fixed at the bottom of the screen (`day_trip_contact_bar`,
 * USR-TRIP02.25); on the page of the hourly car hire, the button "Message on WhatsApp" of its form (`hourly_hire_form`,
 * USR-TRIP03.20), and the chat buttons of the state with no package (`hourly_hire_empty`, USR-TRIP03.13) and of the call
 * to action at its end (`hourly_hire_cta`, USR-TRIP03.22), as the plan of Epic PCAR-104 names them; on the information
 * pages, the chat buttons of the call to action of About us (`about_cta`, USR-INFO01.8) and of How booking works
 * (`how_booking_cta`, USR-INFO03.5), the box "Still have a question?" of the FAQ (`faq_contact`, USR-INFO04.4), and on
 * the Contact page, the cards of the channels and Copy ID of WeChat (`contact_channels`, USR-INFO02.4, .5), and the chat
 * buttons of the call to action at its end (`contact_cta`, USR-INFO02.8), as the plan of Epic PCAR-152 names them; on
 * the page of the cars, "Ask for this car" (`cars_ask`, USR-FLT01.8) and the chat buttons of the call to action at its
 * end (`cars_cta`, USR-FLT01.10), and on the page of the drivers, those of the call to action at its end (`drivers_cta`,
 * USR-FLT02.8), as the plan of Epic PCAR-154 names them.
 *
 * A contact made in the app chooser (USR-BOOK01) has the place of the button that opened it: the floating button
 * (`floating_button`, USR-BOOK01.1), "Chat with us" of the header or the mobile menu, or a button of WeChat.
 */
export type LeadLocation =
  | 'floating_button'
  | 'header'
  | 'mobile_menu'
  | 'footer'
  | 'message_bar'
  | 'routes_empty'
  | 'routes_cta'
  | 'route_prices'
  | 'route_cta'
  | 'route_contact_bar'
  | 'day_trips_empty'
  | 'day_trips_cta'
  | 'day_trip_form'
  | 'day_trip_cta'
  | 'day_trip_contact_bar'
  | 'hourly_hire_form'
  | 'hourly_hire_empty'
  | 'hourly_hire_cta'
  | 'about_cta'
  | 'how_booking_cta'
  | 'faq_contact'
  | 'contact_channels'
  | 'contact_cta'
  | 'cars_ask'
  | 'cars_cta'
  | 'drivers_cta';

/** Sends the `generate_lead` of a click on a contact channel; nothing when the page has no GA4 or Google Ads ID (AC37). */
export function trackLead(
  source: LeadSource,
  location: LeadLocation,
  tag: GoogleTag = googleTag,
): void {
  tag.event(LEAD_EVENT, { lead_source: source, lead_location: location });
}
