import type { Metadata, ResolvingMetadata } from 'next';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { env } from '~/config/env/server';
import { isLocale } from '~/config/i18n';
import { CarsPage } from '~/features/fleet/components/cars-page';
import { carsWebPageLd, firstCarWithImage } from '~/lib/fleet/cars-seo';
import { getDrivers } from '~/lib/fleet/get-drivers';
import { getVehicleTypes } from '~/lib/fleet/get-vehicle-types';
import { CARS_HREF } from '~/lib/fleet/vehicle-type-schema';
import { getRouteList } from '~/lib/routes/get-route-list';
import { buildPageMetadata } from '~/lib/seo/metadata';
import { routeShareImage } from '~/lib/seo/share-image';
import { siteGraphLd } from '~/lib/seo/structured-data';
import { telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

import styles from './page.module.css';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

interface CarsRouteProps {
  params: Promise<{ locale: string }>;
}

/**
 * The metadata of the page of the cars (USR-FLT01 of the SEO section of the SPEC of Epic PCAR-154; AC11): its title and
 * meta description word for word, the title joined to the brand by the template of the layout; the canonical of the page
 * itself, hreflang to the six languages and `x-default` to `/en`; and the photo of the first car that has one as its
 * shared image, or the shared image of the language. While the web has never read the vehicle types, the page itself
 * answers 500 with noindex (NFR5), and this adds nothing to the metadata of the layout.
 */
export async function generateMetadata(
  { params }: CarsRouteProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // Request time before any read of the env or of the vehicle types (ADR-0002).
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [list, t, tRoute, tSeo, { brandName }, { openGraph }] = await Promise.all([
    getVehicleTypes(locale),
    getTranslations({ locale, namespace: 'Cars' }),
    getTranslations({ locale, namespace: 'RoutePage' }),
    getTranslations({ locale, namespace: 'Seo' }),
    getSiteSettings(),
    parent,
  ]);
  if (list === null) return {};

  const shared = firstCarWithImage(list.vehicleTypes);
  const car = shared === null ? '' : tRoute(`offer.${shared.code}.name`);
  const shareImage = routeShareImage({
    cover: shared?.image ?? null,
    coverAlt: shared?.model ? t('imageAlt', { car, model: shared.model.text }) : car,
    siteImages: openGraph?.images,
    siteImageAlt: tSeo('ogImageAlt', { brand: brandName }),
  });
  return buildPageMetadata({
    locale,
    brandName,
    title: t('metaTitle'),
    description: t('metaDescription'),
    pathname: CARS_HREF,
    images: shareImage.images,
    imageAlt: shareImage.alt,
    indexing: env.SITE_INDEXING,
  });
}

/**
 * The page of the cars `/{locale}/cars` (USR-FLT01 of docs/specs/PCAR-154/design.md; AC1–AC5, AC11). The vehicle types
 * come from the cache of the web, or from the last good answer when the api fails; when the web has never read them, the
 * page throws, so `error.tsx` answers 500 with noindex (NFR5). The "From" prices come from the list of routes the other
 * pages read: with no list yet, the page still answers, with no price; and with no drivers yet, with no band of the drivers.
 */
export default async function CarsRoute({ params }: CarsRouteProps) {
  // Request time before any read of the vehicle types (ADR-0002): with no api, `next build` must not prerender the page.
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const [list, routeList, driverList, settings, t, tSeo] = await Promise.all([
    getVehicleTypes(locale),
    getRouteList(locale),
    getDrivers(locale),
    getSiteSettings(),
    getTranslations({ locale, namespace: 'Cars' }),
    getTranslations({ locale, namespace: 'Seo' }),
  ]);
  if (list === null) {
    throw new Error(`Page of the cars: the web has never read the vehicle types of ${locale}`);
  }

  return (
    <>
      <JsonLd
        data={siteGraphLd({
          brandName: settings.brandName,
          telephone: telephoneOf(settings.contactChannels),
          webPage: carsWebPageLd(
            locale,
            {
              title: t('metaTitle'),
              description: t('metaDescription'),
              home: tSeo('home'),
              name: t('breadcrumb'),
            },
            firstCarWithImage(list.vehicleTypes)?.image ?? null,
          ),
        })}
      />
      {/* No photo behind the header: its bar is solid, as on the Contact page. */}
      <main className={styles.page} data-header="solid">
        <CarsPage
          settings={settings}
          vehicleTypes={list.vehicleTypes}
          routeList={routeList}
          drivers={driverList?.drivers ?? []}
        />
      </main>
    </>
  );
}
