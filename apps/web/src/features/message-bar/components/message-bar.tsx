import { type Locale } from '~/config/i18n';
import { MessageBarForm } from '~/features/message-bar/components/message-bar-form';
import { placeSuggestions } from '~/features/message-bar/model/place-suggestions';
import { getRouteList } from '~/lib/routes/get-route-list';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

interface MessageBarProps {
  locale: Locale;
}

/**
 * The message bar of the home page (USR-HOME01.22 of PCAR-52, "Thanh nhắn tin" of the plan): a server component in the
 * hero. It reads the WhatsApp channel of the configuration, whose number `buildContactLinks()` has checked (E.164) and
 * put in the fixed pattern https://wa.me/<number>, and the visible routes of the language, whose places are the
 * suggestions of From and To (AC4). Both reads come from the cache of the web, as the layout's do. With no valid
 * WhatsApp number it renders nothing, and the hero is as it was before the Epic (AC10).
 */
export async function MessageBar({ locale }: MessageBarProps) {
  const [settings, routeList] = await Promise.all([getSiteSettings(), getRouteList(locale)]);
  const whatsApp = buildContactLinks(settings.contactChannels).find(
    (link) => link.channel === 'whatsapp',
  );
  if (!whatsApp) return null;

  return (
    <MessageBarForm
      whatsAppHref={whatsApp.href}
      places={placeSuggestions(routeList?.routes ?? [])}
    />
  );
}
