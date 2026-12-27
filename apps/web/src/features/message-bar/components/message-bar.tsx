import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';

import { type Locale } from '~/config/i18n';
import { type SummaryMessages } from '~/features/message-bar/model/build-message';
import { MessageBarForm } from '~/features/message-bar/components/message-bar-form';
import { placeSuggestions } from '~/features/message-bar/model/place-suggestions';
import { messageBarClientMessages } from '~/i18n/client-messages';
import { getRouteList } from '~/lib/routes/get-route-list';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import enMessages from '../../../../messages/en.json';

/** The language of the summary line of the message: on its own page, the whole message is in it already (AC3). */
const SUMMARY_LOCALE: Locale = 'en';

/** The strings of the English summary line, which only en.json has; the server gives them to the form of every page. */
const ENGLISH_SUMMARY: SummaryMessages = enMessages.MessageBar.summary;

interface MessageBarProps {
  locale: Locale;
}

/**
 * The message bar of the home page (USR-HOME01.22 of PCAR-52, "Thanh nhắn tin" of the plan): a server component in the
 * hero. It reads the WhatsApp channel of the configuration, whose number `buildContactLinks()` has checked (E.164) and
 * put in the fixed pattern https://wa.me/<number>, with no message: the form writes its own; and the visible routes of the language, whose places are the
 * suggestions of From and To (AC4). Both reads come from the cache of the web, as the layout's do. With no valid
 * WhatsApp number it renders nothing, and the hero is as it was before the Epic (AC10). For the message written in
 * advance (Story PCAR-77), it gives the form the brand of the configuration, the places with their English names, and,
 * on every page but /en, the strings of the English summary line (AC2, AC3). The strings of the bar come from a provider
 * around the form, so the pages with no bar do not load them.
 */
export async function MessageBar({ locale }: MessageBarProps) {
  const [settings, routeList, messages] = await Promise.all([
    getSiteSettings(),
    getRouteList(locale),
    getMessages({ locale }),
  ]);
  const whatsApp = buildContactLinks(settings.contactChannels).find(
    (link) => link.channel === 'whatsapp',
  );
  if (!whatsApp) return null;

  return (
    <NextIntlClientProvider locale={locale} messages={messageBarClientMessages(messages)}>
      <MessageBarForm
        whatsAppHref={whatsApp.href}
        brandName={settings.brandName}
        places={placeSuggestions(routeList?.routes ?? [])}
        {...(locale === SUMMARY_LOCALE ? {} : { summaryMessages: ENGLISH_SUMMARY })}
      />
    </NextIntlClientProvider>
  );
}
