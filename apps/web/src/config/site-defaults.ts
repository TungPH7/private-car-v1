import { defaultHolidayTheme } from '~/config/holiday-themes';
// A type import: the client loads this file (the brand name and the global error page), and the schema file runs Zod,
// which is server-only in the web. Under `verbatimModuleSyntax`, `import { type … }` would still run that file.
import type { SiteSettings } from '~/lib/site-settings/site-settings-schema';

/**
 * The site settings the web shows until it has read the api once (NFR6 of PCAR-8, AC25): the default theme, the
 * default brand name, and no contact channel, message or detail. `getSiteSettings()` keeps them for 60 seconds at most,
 * then asks the api again. The brand itself lives in the configuration of the api (AC30); this name is only the
 * fallback.
 */
export const siteDefaults: SiteSettings = {
  brandName: 'Lantern Drivers',
  holidayTheme: defaultHolidayTheme,
  contactChannels: {},
  wechatQr: null,
  openingMessages: {},
  contactInfo: { address: null, mapEmbedUrl: null, replyHours: null, email: null },
};
