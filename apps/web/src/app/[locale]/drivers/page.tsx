import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { isLocale } from '~/config/i18n';
import { DriversPage } from '~/features/fleet/components/drivers-page';
import { requestTime } from '~/lib/date/request-time';
import { DRIVERS_HREF } from '~/lib/fleet/driver-schema';
import { driversWebPageLd } from '~/lib/fleet/drivers-seo';
import { getDrivers } from '~/lib/fleet/get-drivers';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import styles from './page.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

interface DriversRouteProps {
  params: Promise<{ locale: string }>;
}

/**
 * The metadata of the page of the drivers (USR-FLT02 of the SEO section of the SPEC of Epic PCAR-154; AC11): its title
 * and meta description word for word, the title joined to the brand by the template of the layout; the canonical of the
 * page itself, hreflang to the six languages and `x-default` to `/en`; and the shared image of the language, never the
 * photo of a driver (NFR9). With no driver the page still answers 200, with `noindex, follow` while the host is indexed,
 * and no canonical or hreflang (AC8); the first driver lifts it within the 30 seconds of the webhook. While the web has
 * never read the drivers, the page itself answers 500 with noindex (NFR5), and this adds nothing to the metadata of the
 * layout.
 */
export async function generateMetadata(
  { params }: DriversRouteProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // Request time before any read of the env or of the drivers (ADR-0002).
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [list, t, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getDrivers(locale),
    getTranslations({ locale, namespace: 'Drivers' }),
    getTranslations({ locale, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  if (list === null) return {};

  return buildPageMetadata({
    locale,
    brandName,
    title: t('metaTitle'),
    description: t('metaDescription'),
    pathname: DRIVERS_HREF,
    images: openGraph?.images,
    imageAlt: tSeo('ogImageAlt', { brand: brandName }),
    indexing: env.SITE_INDEXING,
    empty: list.drivers.length === 0,
  });
}

/**
 * The page of the drivers `/{locale}/drivers` (USR-FLT02 of docs/specs/PCAR-154/design.md; AC6–AC8, AC11). The drivers
 * come from the cache of the web, or from the last good answer when the api fails; when the web has never read them, the
 * page throws, so `error.tsx` answers 500 with noindex (NFR5), rather than a page "with no driver" that Google would
 * keep. The JSON-LD has the page and its breadcrumb while a driver shows, and never a driver (NFR9).
 */
export default async function DriversRoute({ params }: DriversRouteProps) {
  // Request time before any read of the drivers (ADR-0002): with no api, `next build` must not prerender the page.
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [list, now, settings, t, tSeo] = await Promise.all([
    getDrivers(locale),
    requestTime(),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'Drivers' }),
    getTranslations({ locale, namespace: 'Seo' }),
  ]);
  if (list === null) {
    throw new Error(`Page of the drivers: the web has never read the drivers of ${locale}`);
  }

  return (
    <>
      <JsonLd
        data={siteGraphLd({
          brandName: settings.brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage:
            list.drivers.length > 0
              ? driversWebPageLd(locale, {
                  title: t('metaTitle'),
                  description: t('metaDescription'),
                  home: tSeo('home'),
                  name: t('breadcrumb'),
                })
              : undefined,
        })}
      />
      {/* No photo behind the header: its bar is solid, as on the page of the cars. */}
      <main className={styles.page} data-header="solid">
        <DriversPage settings={settings} drivers={list.drivers} now={now} />
      </main>
    </>
  );
}
