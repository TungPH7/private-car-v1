import { type Locale, localeSettings } from '~/config/i18n';
import { CONTACT_HREF, infoPageHref, type InfoPageName } from '~/lib/info-pages/info-page-schema';
import { mediaUrl } from '~/lib/media/media-url';
import { type ImageRef } from '~/lib/routes/route-schema';
import { localizedUrl } from '~/lib/seo/alternates';
import { type WebPageLdInput } from '~/lib/seo/structured-data';

/** The texts of the JSON-LD of an information page, in the language of the page. */
export interface InfoPageSeoLabels {
  /** The title of the page, without the brand. */
  title: string;
  /** The meta description of the page. */
  description: string;
  /** The name of the home page in the breadcrumb, such as "Home". */
  home: string;
  /** The name of the page in the breadcrumb, such as "Privacy policy". */
  name: string;
}

/**
 * The WebPage of the JSON-LD of an information page in one language, with its breadcrumb Home → the page (SEO section of
 * the SPEC of Epic PCAR-152, "Kỹ thuật"; AC28). About us is an AboutPage, with its photo when it has one.
 */
export function infoPageWebPageLd(
  locale: Locale,
  page: InfoPageName,
  labels: InfoPageSeoLabels,
  image: ImageRef | null = null,
): WebPageLdInput {
  return {
    ...(page === 'about' ? { type: 'AboutPage' } : {}),
    ...webPageLd(locale, infoPageHref(page), labels),
    ...(image
      ? { primaryImage: { url: mediaUrl(image.key), width: image.width, height: image.height } }
      : {}),
  };
}

/** The same of the Contact page (USR-INFO02), a ContactPage. */
export function contactWebPageLd(locale: Locale, labels: InfoPageSeoLabels): WebPageLdInput {
  return { type: 'ContactPage', ...webPageLd(locale, CONTACT_HREF, labels) };
}

function webPageLd(locale: Locale, href: string, labels: InfoPageSeoLabels): WebPageLdInput {
  const url = localizedUrl(locale, href);
  return {
    url,
    name: labels.title,
    description: labels.description,
    inLanguage: localeSettings[locale].languageTag,
    breadcrumb: [
      { name: labels.home, url: localizedUrl(locale, '/') },
      { name: labels.name, url },
    ],
  };
}
