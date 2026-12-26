import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';

import { type Locale } from '~/config/i18n';
import { TripBookingForm } from '~/features/trip-booking/components/trip-booking-form';
import {
  type TripOption,
  type TripSummaryMessages,
} from '~/features/trip-booking/model/build-trip-message';
import { tripBookingClientMessages } from '~/i18n/client-messages';
import { type LeadLocation } from '~/lib/analytics/lead';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import enMessages from '../../../../messages/en.json';

/** The language of the summary line of the message: on its own page, the whole message is in it already (AC6). */
const SUMMARY_LOCALE: Locale = 'en';

/** The strings of the English summary line, which only en.json has; the server gives them to the form of every page. */
const ENGLISH_SUMMARY: TripSummaryMessages = enMessages.TripBooking.summary;

export interface TripBookingProps {
  readonly locale: Locale;
  /** The H3 of the form, which names it. */
  readonly title: string;
  /** What the form can book: the tour of the page, or the hourly packages in the order of the admin. */
  readonly options: readonly TripOption[];
  /** The place of the form in its generate_lead (NFR11). */
  readonly location: LeadLocation;
  /** The class of the form, from the page, which sets its place. */
  readonly className?: string | undefined;
}

/**
 * The WhatsApp form of the page of a tour (USR-TRIP02.15 of Epic PCAR-104, "Hai form WhatsApp" of the plan), which the
 * page of the hourly car hire uses too (USR-TRIP03.14): a server component. It reads the brand and the WhatsApp channel
 * of the configuration from the cache of the web; `buildContactLinks()` has checked the number (E.164) and put it in the
 * fixed pattern https://wa.me/<number>, with no message: the form writes its own. With no valid number it renders nothing, and the page keeps its chat buttons
 * (AC7). The form gets the strings of the English summary line on every page but /en (AC6), and its own strings from a
 * provider around it, so the pages with no form do not load them.
 */
export async function TripBooking({ locale, ...form }: TripBookingProps) {
  const [settings, messages] = await Promise.all([getSiteSettings(), getMessages({ locale })]);
  const whatsApp = buildContactLinks(settings.contactChannels).find(
    (link) => link.channel === 'whatsapp',
  );
  if (!whatsApp) return null;

  return (
    <NextIntlClientProvider locale={locale} messages={tripBookingClientMessages(messages)}>
      <TripBookingForm
        {...form}
        whatsAppHref={whatsApp.href}
        brandName={settings.brandName}
        {...(locale === SUMMARY_LOCALE ? {} : { summaryMessages: ENGLISH_SUMMARY })}
      />
    </NextIntlClientProvider>
  );
}
