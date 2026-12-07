import { ImageResponse } from 'next/og';
import { connection } from 'next/server';

import { getTranslations } from 'next-intl/server';

import { defaultLocale, isLocale } from '~/config/i18n';
import {
  ShareImage,
  shareImageTitleTags,
  shareImageTitleTextTags,
} from '~/features/site/components/share-image';
import { logger } from '~/lib/logger/app-logger';
import { loadOgFonts, ogFontFamiliesOf } from '~/lib/seo/og-fonts';
import {
  SHARE_IMAGE_CACHE_CONTROL,
  SHARE_IMAGE_CONTENT_TYPE,
  SHARE_IMAGE_SIZE,
  shareImageUnavailable,
} from '~/lib/seo/share-image';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';

// The shared image of every page of `[locale]`, `og:image` (Story "Ảnh chia sẻ theo ngôn ngữ" of PCAR-8; SEO section of
// the SPEC, "Open Graph và Twitter card"; AC32). Next adds `og:image` with its type and size to the head of the pages
// under this segment; the home page adds `og:image:alt`, which carries the brand of the configuration and so is no
// static `alt` here.

export const size = SHARE_IMAGE_SIZE;
export const contentType = SHARE_IMAGE_CONTENT_TYPE;

/** The languages written in Hangul, Han or Kana, whose H1 stops at bold with no tracking, as on the pages. */
const CJK_LOCALES = new Set(['ko', 'zh', 'ja']);

/**
 * A PNG of 1200 × 630 drawn at request time, never at build: the brand comes from the site settings (AC30), so a new
 * brand shows in the image with no new build. The fonts come from Google Fonts on the server; when they fail, the image
 * answers 503, never cached, and the crawler asks again.
 */
export default async function OpengraphImage({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: segment } = await params;
  const locale = isLocale(segment) ? segment : defaultLocale;
  const [t, { brandName }] = await Promise.all([
    getTranslations({ locale, namespace: 'Home' }),
    getSiteSettings(),
  ]);
  const chip = t('chip');
  // Every character the image draws, so that Google sends the glyphs of these alone.
  const text = `${brandName}${chip}${t.markup('title', shareImageTitleTextTags)}`;

  let fonts;
  try {
    fonts = await loadOgFonts(locale, text);
  } catch (error) {
    logger.error('Shared image: the fonts could not be read from Google Fonts', {
      locale,
      error: error instanceof Error ? error.message : String(error),
    });
    return shareImageUnavailable();
  }

  return new ImageResponse(
    <ShareImage
      brandName={brandName}
      chip={chip}
      title={t.rich('title', shareImageTitleTags)}
      fontFamily={ogFontFamiliesOf(locale)
        .map((family) => `'${family}'`)
        .join(', ')}
      cjk={CJK_LOCALES.has(locale)}
    />,
    {
      ...SHARE_IMAGE_SIZE,
      fonts: [...fonts],
      headers: { 'Cache-Control': SHARE_IMAGE_CACHE_CONTROL },
    },
  );
}
