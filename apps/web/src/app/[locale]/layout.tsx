import type { Metadata } from 'next';
import { type ReactNode } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { JsonLd } from '~/components/seo/json-ld';
import { ThemeProvider } from '~/components/theme-provider';
import { ThemeSwitcher } from '~/components/theme-switcher';
import { WebVitals } from '~/components/web-vitals';
import { zalandoSans } from '~/config/fonts';
import { defaultLocale, isLocale, localeSettings, locales } from '~/config/i18n';
import { BrandNameProvider } from '~/features/site/components/brand-name';
import { SiteFooter } from '~/features/site/components/site-footer';
import { SiteHeader } from '~/features/site/components/site-header';
import { getCopyrightYear } from '~/features/site/model/get-copyright-year';
import { findChatWithUsLink } from '~/features/site/model/site';
import { formatPageTitle } from '~/lib/seo/page-title';
import { getSiteUrl } from '~/lib/seo/site-url';
import { organizationLd, webSiteLd } from '~/lib/seo/structured-data';
import { buildContactLinks, telephoneOf } from '~/lib/site-settings/contact-links';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

// The design system (ADR-0003): tokens, reset and base type, then the shared ld-* classes. globals.css holds only the
// styles of the template's home page and density toggle, until the home page of Lantern Drivers replaces them.
import '~/styles/tokens.css';
import '~/styles/base.css';
import '~/styles/components.css';
import '~/app/globals.css';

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
 *  - `description`/`openGraph`/`twitter` ĐÃ DỊCH theo locale. Ảnh OG KHÔNG khai tay: lấy tự động từ
 *    `opengraph-image.tsx` (file convention).
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  // Request time before any read of the env: a prerender at build would write the URL of the build machine.
  await connection();
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Seo' });
  const { brandName } = await getSiteSettings();
  // og:locale of the page and og:locale:alternate of the five other languages, from the one list of languages.
  const current = isLocale(locale) ? locale : defaultLocale;
  const ogLocale = localeSettings[current].ogLocale;
  const ogAlternateLocales = locales
    .filter((other) => other !== current)
    .map((other) => localeSettings[other].ogLocale);

  return {
    metadataBase: new URL(getSiteUrl()),
    title: { default: brandName, template: formatPageTitle('%s', brandName) },
    description: t('siteDescription'),
    applicationName: brandName,
    openGraph: {
      type: 'website',
      siteName: brandName,
      locale: ogLocale,
      alternateLocale: ogAlternateLocales,
    },
    twitter: { card: 'summary_large_image' },
  };
}

/**
 * ROOT LAYOUT trong segment [locale] (KHÔNG có app/layout.tsx riêng). Folder 09:
 * - validate locale bằng `isLocale` (next-intl 4.13 chưa export `hasLocale`) → notFound;
 * - `setRequestLocale` cho RSC đọc locale khi RENDER TĨNH (gọi ở MỌI layout+page tĩnh);
 * - `NextIntlClientProvider` (v4 tự kế thừa locale+messages từ getRequestConfig) → client
 *   component (LanguageSwitcher of the header) dùng `useTranslations`/`useLocale` được.
 */
export default async function LocaleLayout({
  children,
  params,
}: Readonly<{ children: ReactNode; params: Promise<{ locale: string }> }>) {
  // Request time before any read of the env (ADR-0002): the JSON-LD below holds the public URL of the environment.
  await connection();
  const { locale } = await params; // ⚠️ Next 16: params là Promise → await
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  // Năm bản quyền qua `use cache` (folder 10): current-time không đọc trực tiếp lúc prerender.
  const copyrightYear = await getCopyrightYear();
  // The brand and the contact channels of the configuration (AC30), or the last good ones, or the defaults of the web
  // when the api fails (AC25). A channel with no value or a malformed one has no link anywhere (AC31).
  const settings = await getSiteSettings();
  const contactLinks = buildContactLinks(settings.contactChannels);

  return (
    // The BCP 47 tag of the language (zh-Hans for /zh), which base.css also reads to pick the font stack of Korean,
    // Japanese and Chinese: the fonts of the device, no CJK font file (AC16).
    <html
      lang={localeSettings[locale].languageTag}
      className={zalandoSans.variable}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        {/* JSON-LD SITE-WIDE (folder 21): thực thể Organization + WebSite, language-neutral, with the public URL of
            the environment read after connection() above, and the brand and the phone of the configuration. */}
        <JsonLd
          data={organizationLd({
            brandName: settings.brandName,
            telephone: telephoneOf(settings.contactChannels),
          })}
        />
        <JsonLd data={webSiteLd(settings.brandName)} />
        {/* RUM Web Vitals (folder 18): client island trả null → đẩy Core Web Vitals vào seam
            Analytics. Không đọc dữ liệu request-time → an toàn ở static shell dưới cacheComponents. */}
        <WebVitals />
        {/* ThemeProvider (next-themes, folder 22) bọc NGOÀI: client provider KHÔNG đọc
            request-time / KHÔNG Math.random → an toàn static shell (giữ PPR `◐`). Đặt
            ngoài NextIntlClientProvider để ThemeSwitcher có CẢ theme + i18n context. */}
        <ThemeProvider>
          <NextIntlClientProvider>
            {/* USR-HOME01.1: the header, with the brand of the configuration and Chat with us to WhatsApp when it has a
                value (AC4). The theme switcher below moves into the header and the footer with its own item. */}
            <SiteHeader
              brandName={settings.brandName}
              chatLink={findChatWithUsLink(contactLinks)}
            />
            <ThemeSwitcher />
            {/* The brand for the client components under the layout, such as the title of error.tsx. */}
            <BrandNameProvider brandName={settings.brandName}>{children}</BrandNameProvider>
            {/* app → feature: composition root ghép feature `site`. */}
            <SiteFooter
              brandName={settings.brandName}
              contactLinks={contactLinks}
              year={copyrightYear}
            />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
