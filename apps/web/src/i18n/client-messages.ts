import { type Messages } from 'next-intl';

// The strings a provider of next-intl gives the browser travel in the HTML of the page, so a provider gets those of its
// client components only: the server translates every other string itself. client-messages.test.ts follows the imports
// of the client files and fails when one of them reads a string that is not here.

/** The strings of the client components of every page: the header, the footer, the contact links, the app chooser, the error page. */
export function layoutClientMessages({
  ChatChooser,
  ContactChannel,
  Error,
  Header,
  LanguageSwitcher,
  Theme,
}: Messages) {
  return { ChatChooser, ContactChannel, Error, Header, LanguageSwitcher, Theme };
}

/** The strings of the message bar of the home page, which has a provider of its own: no other page loads them. */
export function messageBarClientMessages({ MessageBar }: Messages) {
  return { MessageBar };
}

/** The strings of the WhatsApp form of a tour, which has a provider of its own: no other page loads them. */
export function tripBookingClientMessages({ Routes, TripBooking }: Messages) {
  return { Routes: { vehicle: Routes.vehicle }, TripBooking };
}
