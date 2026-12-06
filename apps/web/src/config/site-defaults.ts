import { defaultHolidayTheme } from '~/config/holiday-themes';
import { type SiteSettings } from '~/lib/site-settings/site-settings-schema';

/**
 * The site settings the web shows until it has read the api once (NFR6 of PCAR-8, AC25): the default theme, the
 * default brand name and no contact channel. `getSiteSettings()` keeps them for 60 seconds at most, then asks the api
 * again. The brand itself lives in the configuration of the api (AC30); this name is only the fallback.
 */
export const siteDefaults: SiteSettings = {
  brandName: 'Lantern Drivers',
  holidayTheme: defaultHolidayTheme,
  contactChannels: {},
};
