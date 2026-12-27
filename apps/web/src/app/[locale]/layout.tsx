import type { Metadata } from 'next';
import { type ReactNode } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { SolidSurfaceScript } from '~/components/solid-surface-script';
import { ThemeProvider } from '~/components/theme-provider';
import { WebVitals } from '~/components/web-vitals';
import { env } from '~/config/env/server';
import { zalandoSans } from '~/config/fonts';
import { isLocale, localeSettings, locales } from '~/config/i18n';
import { ChatFab } from '~/features/chat-chooser/components/chat-fab';
import { chooserQrOf } from '~/features/chat-chooser/model/chooser-qr';
import { BrandNameProvider } from '~/features/site/components/brand-name';
import { SiteFooter } from '~/features/site/components/site-footer';
import { SiteHeader } from '~/features/site/components/site-header';
import { getCopyrightYear } from '~/features/site/model/get-copyright-year';
import { selectPopularDayTrips } from '~/features/site/model/popular-day-trips';
import { selectPopularRoutes } from '~/features/site/model/popular-routes';
import { layoutClientMessages } from '~/i18n/client-messages';
import { googleTagIdsOf } from '~/lib/analytics/gtag';
import { GtagLoader } from '~/lib/analytics/gtag-loader';
import { getRouteList } from '~/lib/routes/get-route-list';
import { buildRouteSlugMap, buildTourSlugMap } from '~/lib/routes/route-slug-map';
import { buildSiteMetadata } from '~/lib/seo/metadata';
import { getSiteUrl } from '~/lib/seo/site-url';
import { openingMessage } from '~/lib/chat/opening-message';
import { buildContactLinks, validChannelsOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';
import { getTourList } from '~/lib/tours/get-tour-list';

// The design system (ADR-0003): tokens, reset and base type, then the shared ld-* classes. Each screen keeps its own
// layout in the CSS module of its component, such as the hero of the home page (PCAR-23).
import '~/styles/tokens.css';
import '~/styles/base.css';
import '~/styles/components.css';

/**
 * Every route of `[locale]` renders at request time (ADR-0002): the public URL, and later the indexing flag and the
 * brand, are read when the server runs, never written into the build (NFR15). `instant = false` lets this layout block
 * on `connection()` with no `<Suspense>` around it, so `<head>` is complete and `notFound()` answers a real 404 before
 * the first byte, and `next build` prerenders no page of `[locale]`, on purpose.
 */
export const instant = false;

/**
 * The locales, for the build only. Next 16.4 with Cache Components refuses to build a root layout whose root param has
 * no value here ("A required root parameter (locale) was not provided in generateStaticParams"), so the function stays,
 * although ADR-0002 meant to drop it. It prerenders nothing: `connection()` below stops every prerender of `[locale]`.
 */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

/**
 * Metadata GỐC (folder 21) — Next merge NÔNG từ gốc xuống nên đây là mặc định cho MỌI trang con:
 *  - `metadataBase`: the public URL of the environment, the SITE_URL of the server read at request time → field URL
 *    tương đối (canonical/hreflang/og) tự ghép thành tuyệt đối;
 *  - `title.template` `%s · <brand name>` + `title.default`: the brand name of the configuration (AC30), read from
 *    the cached site settings, so a new brand shows without a new build; a page with no title gets the brand alone;
 *  - the Open Graph of the site in the language of the page and the large image Twitter card (AC32); a page that is
 *    indexed sets its own Open Graph. Ảnh OG KHÔNG khai tay: lấy tự động từ `opengraph-image.tsx` (file convention);
 *  - the naver-site-verification tag, only when NAVER_SITE_VERIFICATION has a value (SEO section of the SPEC, Q32);
 *  - `noindex` on every page while SITE_INDEXING, the indexing flag of the environment, is off (AC34).
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  // Request time before any read of the env: a prerender at build would write the URL of the build machine.
  await connection();
  const { locale } = await params;
  const { brandName } = await getSiteSettings();

  return buildSiteMetadata({
    locale,
    brandName,
    siteUrl: getSiteUrl(),
    naverSiteVerification: env.NAVER_SITE_VERIFICATION,
    indexing: env.SITE_INDEXING,
  });
}

/**
 * ROOT LAYOUT trong segment [locale] (KHÔNG có app/layout.tsx riêng). Folder 09:
 * - validate locale bằng `isLocale` (next-intl 4.13 chưa export `hasLocale`) → notFound;
 * - `setRequestLocale` cho RSC đọc locale khi RENDER TĨNH (gọi ở MỌI layout+page tĩnh);
 * - `NextIntlClientProvider` (v4 tự kế thừa locale từ getRequestConfig) → client component (LanguageSwitcher of the
 *   header) dùng `useTranslations`/`useLocale` được, chỉ với chuỗi của client component (client-messages.ts).
 */
export default async function LocaleLayout({
  children,
  params,
}: Readonly<{ children: ReactNode; params: Promise<{ locale: string }> }>) {
  // Request time before any read of the env or of the site settings (ADR-0002).
  await connection();
  const { locale } = await params; // ⚠️ Next 16: params là Promise → await
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  // Năm bản quyền qua `use cache` (folder 10): current-time không đọc trực tiếp lúc prerender.
  const copyrightYear = await getCopyrightYear();
  // The brand and the contact channels of the configuration (AC30), or the last good ones, or the defaults of the web
  // when the api fails (AC25). A channel with no value or a malformed one has no link anywhere (AC31).
  // The visible routes of the language, read beside them, for the language switcher on the page of a route (AC28): the
  // slug of each route in the languages it is published in; and for the column "Popular routes" of the footer, the
  // first five (AC15 of PCAR-52). A list the web has never read counts as no route, so every page still answers 200
  // (NFR3) and the footer has no column (AC14). The visible tours of the language, in the same way, for the page of a
  // tour (AC8 of PCAR-104) and for the column "Popular day trips" (AC2, AC3 of PCAR-104).
  const [settings, routeList, tourList] = await Promise.all([
    getSiteSettings(),
    getRouteList(locale),
    getTourList(locale),
  ]);
  const routeSlugs = buildRouteSlugMap(routeList);
  const tourSlugs = buildTourSlugMap(tourList);
  const popularRoutes = selectPopularRoutes(routeList);
  const popularDayTrips = selectPopularDayTrips(tourList);
  // Each app that takes one opens with the message of the admin in the language of the page (AC14 of PCAR-152).
  const message = openingMessage(settings, locale);
  const contactLinks = buildContactLinks(settings.contactChannels, { message });
  // "Chat with us" and the floating button are there while a channel shows (AC12 of PCAR-152).
  const hasChat = contactLinks.length > 0;
  // The IDs of GA4 and Google Ads of the environment, read at request time and already checked by the env schema: a
  // malformed one counts as missing (NFR15). Empty on Development and Staging, and on Production until the Privacy page.
  const googleTag = { ga4MeasurementId: env.GA4_MEASUREMENT_ID, googleAdsId: env.GOOGLE_ADS_ID };

  return (
    // The BCP 47 tag of the language (zh-Hans for /zh), which base.css also reads to pick the font stack of Korean,
    // Japanese and Chinese: the fonts of the device, no CJK font file (AC16).
    // data-holiday: the holiday theme of the configuration, or the last good one, or `default` when the api fails
    // (AC22, AC23, AC25), in the HTML of the server, so the first frame has its colours and the snow of the hero; a code
    // the web has no tokens for is already `default` (site-settings-schema.ts). next-themes sets data-mode beside it.
    <html
      lang={localeSettings[locale].languageTag}
      className={zalandoSans.variable}
      data-holiday={settings.holidayTheme}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        {/* The solid surface of the glass (AC29, NFR8): an inline script in <head>, before the first frame, puts ld-solid
            on <html> on a device that asks for less transparency or motion, or on a weak device. */}
        <SolidSurfaceScript />
        {/* No JSON-LD here: each page renders its one `@graph`, with the Organization and the WebSite of the site and
            the WebPage of an indexed page (SEO section of the SPEC of PCAR-8). */}
        {/* RUM Web Vitals (folder 18): client island trả null → đẩy Core Web Vitals vào seam
            Analytics. Không đọc dữ liệu request-time → an toàn ở static shell dưới cacheComponents. */}
        <WebVitals />
        {/* GA4 and Google Ads (AC36–AC38, NFR21): the loader is on the page only when the server has an ID, so a page
            with none loads no script of Google and sends no event (AC37). It starts gtag.js after the load event, at
            the first click or 5 seconds later, never during a scroll, after Consent Mode, and the contact links send
            generate_lead through it. */}
        {googleTagIdsOf(googleTag).length > 0 ? <GtagLoader {...googleTag} /> : null}
        {/* The light and dark theme (AC18, AC19): next-themes, whose blocking script comes first in <body>, before any
            content, so data-mode is set before the first paint. Outside NextIntlClientProvider, so the theme controls of
            the header and the footer have both contexts. */}
        <ThemeProvider>
          <NextIntlClientProvider messages={layoutClientMessages(await getMessages())}>
            {/* USR-HOME01.1: the header, with the brand of the configuration and Chat with us when a channel shows (AC4), the main menu with "Routes" (AC15) and "Day trips" (AC3 of PCAR-104), the theme button from
                900px (AC19), and the language switcher, which keeps the page of a route (AC28) or of a tour (AC8 of
                PCAR-104). */}
            <SiteHeader
              brandName={settings.brandName}
              hasChat={hasChat}
              routeSlugs={routeSlugs}
              tourSlugs={tourSlugs}
            />
            {/* The brand for the client components under the layout, such as the title of error.tsx. */}
            <BrandNameProvider brandName={settings.brandName}>{children}</BrandNameProvider>
            {/* app → feature: composition root ghép feature `site`. USR-HOME01.16, USR-HOME01.31: the columns "Popular routes"
                and "Popular day trips". */}
            <SiteFooter
              brandName={settings.brandName}
              contactLinks={contactLinks}
              popularRoutes={popularRoutes}
              popularDayTrips={popularDayTrips}
              year={copyrightYear}
            />
            {/* USR-BOOK01: the floating contact button and its app chooser, on every page, the 404 too. */}
            {hasChat ? (
              <ChatFab
                channels={validChannelsOf(settings.contactChannels)}
                message={message}
                wechatQr={chooserQrOf(settings.wechatQr)}
              />
            ) : null}
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
