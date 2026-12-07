import 'server-only';

import { cacheLife } from 'next/cache';

import { type Locale } from '~/config/i18n';

/**
 * The fonts of the shared image (plan of PCAR-8, Architecture Decisions "Ảnh chia sẻ"). The image renderer needs the
 * font files themselves, so the server reads them from the CSS2 API of Google Fonts with `text=`: Google sends only the
 * glyphs of the characters the image draws, a few kilobytes even for Korean, Chinese and Japanese. This is the one call
 * of the server to Google; the browser never calls Google for a font. Korean, Chinese and Japanese take the Noto of
 * their language after Zalando Sans, the font of the design system, so that no character of the image is a box (AC16).
 */

/** The CSS2 API of Google Fonts. */
const GOOGLE_FONTS_CSS2_URL = 'https://fonts.googleapis.com/css2';

/** How long the server waits for each answer of Google: the image is drawn while a crawler waits for it. */
const FONT_TIMEOUT_MS = 5000;

/** The weights the image renderer accepts. */
type FontWeight = 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;

interface FontFamily {
  readonly name: string;
  readonly weights: readonly FontWeight[];
}

/**
 * Zalando Sans in the weights of the image: semibold for the chip, bold for the Latin words of an H1 in Korean,
 * Japanese or Chinese, extrabold for the wordmark and the H1 of the other languages.
 */
const BRAND_FAMILY: FontFamily = { name: 'Zalando Sans', weights: [600, 700, 800] };

/** The weights of the Noto fonts: Korean, Japanese and Chinese stop at 700, as on the pages (base.css). */
const CJK_WEIGHTS: readonly FontWeight[] = [600, 700];

/** The Noto of each language written in Han, Hangul or Kana; the other languages need Zalando Sans alone. */
const CJK_FAMILIES: Partial<Record<Locale, FontFamily>> = {
  ko: { name: 'Noto Sans KR', weights: CJK_WEIGHTS },
  zh: { name: 'Noto Sans SC', weights: CJK_WEIGHTS },
  ja: { name: 'Noto Sans JP', weights: CJK_WEIGHTS },
};

/** A font of the image, in the shape the `fonts` option of `ImageResponse` takes. */
export interface OgFont {
  readonly name: string;
  readonly data: ArrayBuffer;
  readonly weight: FontWeight;
  readonly style: 'normal';
}

/** One `@font-face` of the CSS of Google: its weight and the URL of its file. */
export interface FontFace {
  readonly weight: FontWeight;
  readonly url: string;
}

/** The fonts of the image could not be read; the image answers 503 and is drawn again on the next request. */
export class OgFontError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'OgFontError';
  }
}

function familiesOf(locale: Locale): FontFamily[] {
  const cjk = CJK_FAMILIES[locale];
  return cjk ? [BRAND_FAMILY, cjk] : [BRAND_FAMILY];
}

/** The families of the image of a language, in the order of its `font-family`. */
export function ogFontFamiliesOf(locale: Locale): string[] {
  return familiesOf(locale).map(({ name }) => name);
}

/** The URL of the CSS of a family in some weights, for only the characters of `text`, each one once. */
export function fontCssUrl(family: string, weights: readonly number[], text: string): string {
  const url = new URL(GOOGLE_FONTS_CSS2_URL);
  url.searchParams.set('family', `${family}:wght@${weights.join(';')}`);
  url.searchParams.set('text', [...new Set(text)].join(''));
  return url.toString();
}

const FONT_FACE = /@font-face\s*{([^}]*)}/g;
const FONT_WEIGHT = /font-weight:\s*(\d{3})/;
/** The image renderer reads TrueType and OpenType, not WOFF2: Google sends TrueType to a client that is no browser. */
const FONT_SOURCE = /src:\s*url\(([^)]+)\)\s*format\('(?:truetype|opentype)'\)/;

/** The faces of the CSS of Google that the image renderer can read. */
export function parseFontFaces(css: string): FontFace[] {
  return [...css.matchAll(FONT_FACE)].flatMap(([, body = '']) => {
    const weight = FONT_WEIGHT.exec(body)?.[1];
    const url = FONT_SOURCE.exec(body)?.[1];
    return weight && url ? [{ weight: Number(weight) as FontWeight, url }] : [];
  });
}

async function fetchOk(url: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(FONT_TIMEOUT_MS) });
  } catch (error) {
    throw new OgFontError(`Google Fonts cannot be reached: ${new URL(url).host}`, {
      cause: error,
    });
  }
  if (!response.ok) {
    throw new OgFontError(`Google Fonts answered ${response.status} for ${new URL(url).pathname}`);
  }
  return response;
}

async function loadFamily(family: FontFamily, text: string): Promise<OgFont[]> {
  const css = await (await fetchOk(fontCssUrl(family.name, family.weights, text))).text();
  const faces = parseFontFaces(css);
  if (faces.length === 0) {
    throw new OgFontError(`Google Fonts sent no TrueType face of ${family.name}`);
  }
  return Promise.all(
    faces.map(async ({ weight, url }) => ({
      name: family.name,
      data: await (await fetchOk(url)).arrayBuffer(),
      weight,
      style: 'normal' as const,
    })),
  );
}

/**
 * The fonts of the image of a language, for the characters of `text`: its brand, H1 and chip. Kept in the cache of
 * the server for as long as it runs, per language and text, so Google is called again only for a new brand or a new
 * string. A failure throws `OgFontError` and is not cached, so the next request tries again.
 */
export async function loadOgFonts(locale: Locale, text: string): Promise<OgFont[]> {
  'use cache';
  cacheLife('max');

  const families = await Promise.all(familiesOf(locale).map((family) => loadFamily(family, text)));
  return families.flat();
}
