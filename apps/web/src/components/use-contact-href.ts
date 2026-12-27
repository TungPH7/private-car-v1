import { useLocale } from 'next-intl';

import { defaultLocale, isLocale } from '~/config/i18n';
import { getPathname } from '~/i18n/navigation';
import { WECHAT_HREF } from '~/lib/site-settings/contact-links';

/** The Contact page in the language of the page: where a button of the app chooser leads until its script is there. */
export function useContactHref(): string {
  const locale = useLocale();
  return getPathname({ href: WECHAT_HREF, locale: isLocale(locale) ? locale : defaultLocale });
}
