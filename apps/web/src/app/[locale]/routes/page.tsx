import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { isLocale } from '~/config/i18n';
import { CtaBand } from '~/features/routes/components/cta-band';
import { RouteList } from '~/features/routes/components/route-list';
import { RoutesIntro } from '~/features/routes/components/routes-intro';
import { getRouteList } from '~/lib/routes/get-route-list';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import styles from './page.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

/** The id of the H1, which names the list of cards. */
const TITLE_ID = 'routes-title';

/**
 * The route list `/{locale}/routes` (USR-ROUT01 of docs/specs/PCAR-52/design.md): the label, the H1 and the description,
 * then one card per visible route of the language in the order of the admin (AC13), and the call to action with the
 * chat buttons; or, with no visible route, the state that says so, with the chat buttons, and still 200 (AC14).
 *
 * The routes come from the cache of the web, or from the last good list when the api fails (AC22). When the web has
 * never read a list, the page throws, so `error.tsx` answers 500 with noindex, rather than a page "with no route" that
 * Google would keep (NFR3, SEO section of the SPEC). The title, meta description, JSON-LD, canonical, hreflang and
 * noindex of the page are Story PCAR-72, "SEO của danh sách tuyến và sitemap".
 */
export default async function RoutesPage({ params }: { params: Promise<{ locale: string }> }) {
  // Request time before any read of the routes (ADR-0002): the page and its layout render side by side, so without it
  // `next build` would try the list in a prerender, with no api to read.
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [list, settings, t] = await Promise.all([
    getRouteList(locale),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'Routes' }),
  ]);
  if (list === null) {
    throw new Error(`Route list: the web has never read the routes of ${locale}`);
  }
  // The channels of the configuration with a well-formed value, as in the footer (AC31 of PCAR-8).
  const contactLinks = buildContactLinks(settings.contactChannels);

  return (
    // No photo behind the header: its bar is solid, as on the error pages (USR-ROUT01.1).
    <main className={styles.page} data-header="solid">
      <RoutesIntro titleId={TITLE_ID} />
      {/* USR-ROUT01.5, or USR-ROUT01.12 with no route */}
      <div className={styles.list}>
        <RouteList
          routes={list.routes}
          vndPerUsd={list.vndPerUsd}
          contactLinks={contactLinks}
          labelledBy={TITLE_ID}
        />
      </div>
      {/* USR-ROUT01.13: under the cards only; the state with no route has its own chat buttons. */}
      {list.routes.length > 0 ? (
        <div className={styles.cta}>
          <CtaBand
            title={t('ctaTitle')}
            text={t('ctaText')}
            contactLinks={contactLinks}
            location="routes_cta"
          />
        </div>
      ) : null}
    </main>
  );
}
