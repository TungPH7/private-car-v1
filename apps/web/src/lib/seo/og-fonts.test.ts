// @vitest-environment node
import { http, HttpResponse } from 'msw';
import { describe, expect, test, vi } from 'vitest';

import {
  fontCssUrl,
  loadOgFonts,
  OgFontError,
  ogFontFamiliesOf,
  parseFontFaces,
} from '~/lib/seo/og-fonts';
import { server } from '~/testing/msw/server';

// The fonts of the shared image (Story "Ảnh chia sẻ theo ngôn ngữ" of PCAR-8, plan "Ảnh chia sẻ"): read on the server
// from the CSS2 API of Google Fonts, with `text=` so that Google sends only the glyphs the image draws, and Noto of the
// language for Korean, Chinese and Japanese, so no character becomes a box (AC16). cacheLife only runs inside Next.

const { cacheLife } = vi.hoisted(() => ({ cacheLife: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife }));

const CSS2_URL = 'https://fonts.googleapis.com/css2';

/** The CSS the CSS2 API answers a client with no browser user agent: one TrueType face per weight. */
function cssOf(family: string, weights: readonly number[]): string {
  const slug = family.replaceAll(' ', '-');
  return weights
    .map(
      (weight) => `@font-face {
  font-family: '${family}';
  font-style: normal;
  font-weight: ${weight};
  src: url(https://fonts.gstatic.com/l/font?kit=${slug}-${weight}&v=v3) format('truetype');
}`,
    )
    .join('\n');
}

/** The bytes of a font file of the stub, which name its family and weight. */
const fontBytes = (kit: string) => new TextEncoder().encode(kit).buffer;

/** Answers the CSS2 API and the font files like Google does, and records the CSS requests. */
function stubGoogleFonts() {
  const cssRequests: URL[] = [];
  server.use(
    http.get(CSS2_URL, ({ request }) => {
      const url = new URL(request.url);
      cssRequests.push(url);
      const [family = '', axes = ''] = (url.searchParams.get('family') ?? '').split(':wght@');
      return new HttpResponse(cssOf(family, axes.split(';').map(Number)), {
        headers: { 'content-type': 'text/css' },
      });
    }),
    http.get('https://fonts.gstatic.com/l/font', ({ request }) =>
      HttpResponse.arrayBuffer(fontBytes(new URL(request.url).searchParams.get('kit') ?? '')),
    ),
  );
  return cssRequests;
}

describe('ogFontFamiliesOf', () => {
  test('draws Latin and Vietnamese with Zalando Sans, the font of the design system', () => {
    expect(ogFontFamiliesOf('en')).toEqual(['Zalando Sans']);
    expect(ogFontFamiliesOf('vi')).toEqual(['Zalando Sans']);
    expect(ogFontFamiliesOf('fr')).toEqual(['Zalando Sans']);
  });

  test.each([
    ['ko', 'Noto Sans KR'],
    ['zh', 'Noto Sans SC'],
    ['ja', 'Noto Sans JP'],
  ] as const)(
    'AC16 draws /%s with %s after Zalando Sans, so no character is a box',
    (locale, noto) => {
      expect(ogFontFamiliesOf(locale)).toEqual(['Zalando Sans', noto]);
    },
  );
});

describe('fontCssUrl', () => {
  test('asks the CSS2 API for the weights of the family and only the characters of the image', () => {
    const url = new URL(fontCssUrl('Zalando Sans', [600, 800], 'Hue Huế'));

    expect(`${url.origin}${url.pathname}`).toBe(CSS2_URL);
    expect(url.searchParams.get('family')).toBe('Zalando Sans:wght@600;800');
    // Each character once, so the same image always asks for the same URL.
    expect([...(url.searchParams.get('text') ?? '')].sort()).toEqual([...'Hue ế'].sort());
  });
});

describe('parseFontFaces', () => {
  test('reads the weight and the TrueType URL of each face', () => {
    expect(parseFontFaces(cssOf('Noto Sans JP', [600, 700]))).toEqual([
      { weight: 600, url: 'https://fonts.gstatic.com/l/font?kit=Noto-Sans-JP-600&v=v3' },
      { weight: 700, url: 'https://fonts.gstatic.com/l/font?kit=Noto-Sans-JP-700&v=v3' },
    ]);
  });

  test('skips a face with no TrueType or OpenType source, which the image renderer cannot read', () => {
    const woff2 = `@font-face {
  font-family: 'Zalando Sans';
  font-weight: 800;
  src: url(https://fonts.gstatic.com/s/zalandosans/v3/latin.woff2) format('woff2');
}`;

    expect(parseFontFaces(woff2)).toEqual([]);
  });
});

describe('loadOgFonts', () => {
  test('loads Zalando Sans in every weight of the image for a Latin language', async () => {
    const cssRequests = stubGoogleFonts();

    const fonts = await loadOgFonts('en', 'Lantern Drivers');

    expect(cssRequests).toHaveLength(1);
    expect(fonts.map(({ name, weight, style }) => ({ name, weight, style }))).toEqual([
      { name: 'Zalando Sans', weight: 600, style: 'normal' },
      { name: 'Zalando Sans', weight: 700, style: 'normal' },
      { name: 'Zalando Sans', weight: 800, style: 'normal' },
    ]);
    expect(new TextDecoder().decode(fonts[2]?.data)).toBe('Zalando-Sans-800');
  });

  test('AC16 loads Noto Sans KR next to Zalando Sans for /ko', async () => {
    stubGoogleFonts();

    const fonts = await loadOgFonts('ko', '다낭 Lantern Drivers');

    expect(fonts.map(({ name, weight }) => `${name} ${weight}`)).toEqual([
      'Zalando Sans 600',
      'Zalando Sans 700',
      'Zalando Sans 800',
      'Noto Sans KR 600',
      'Noto Sans KR 700',
    ]);
  });

  test('keeps the fonts in the cache of the server until it restarts', async () => {
    stubGoogleFonts();

    await loadOgFonts('vi', 'Đà Nẵng');

    expect(cacheLife).toHaveBeenCalledWith('max');
  });

  test('fails when the CSS2 API answers an error, so the image answers 503', async () => {
    server.use(http.get(CSS2_URL, () => new HttpResponse(null, { status: 500 })));

    await expect(loadOgFonts('en', 'Lantern Drivers')).rejects.toBeInstanceOf(OgFontError);
  });

  test('fails when the CSS2 API cannot be reached', async () => {
    server.use(http.get(CSS2_URL, () => HttpResponse.error()));

    await expect(loadOgFonts('en', 'Lantern Drivers')).rejects.toBeInstanceOf(OgFontError);
  });

  test('fails when the CSS has no face the image can use', async () => {
    server.use(http.get(CSS2_URL, () => new HttpResponse('/* nothing */')));

    await expect(loadOgFonts('ja', 'ダナン')).rejects.toThrow(/Noto Sans JP|Zalando Sans/);
  });

  test('fails when a font file cannot be read', async () => {
    stubGoogleFonts();
    server.use(
      http.get('https://fonts.gstatic.com/l/font', () => new HttpResponse(null, { status: 404 })),
    );

    await expect(loadOgFonts('en', 'Lantern Drivers')).rejects.toBeInstanceOf(OgFontError);
  });
});
