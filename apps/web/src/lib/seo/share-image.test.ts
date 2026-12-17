// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, test } from 'vitest';

import {
  SHARE_IMAGE_CACHE_CONTROL,
  SHARE_IMAGE_CONTENT_TYPE,
  routeShareImage,
  SHARE_IMAGE_SIZE,
  shareImageTokens,
  shareImageUnavailable,
  transparent,
} from '~/lib/seo/share-image';

// The shared image of the web (Story "Ảnh chia sẻ theo ngôn ngữ" of PCAR-8; SEO section of the SPEC, "Open Graph và
// Twitter card"). The image renderer reads no CSS, so the image carries the values of the tokens it uses; this test
// keeps them equal to the light theme of tokens.css, the one source of the colours of the web (ADR-0003).

const tokensCss = readFileSync(
  fileURLToPath(new URL('../../styles/tokens.css', import.meta.url)),
  'utf8',
);

/** The declarations of the first `:root {…}` block of tokens.css, the light mode of the default theme. */
function lightTokens(): Map<string, string> {
  const source = tokensCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const start = source.indexOf(':root {');
  const body = source.slice(start + ':root {'.length, source.indexOf('}', start));
  return new Map(
    body
      .split(';')
      .map((declaration) => declaration.trim())
      .filter((declaration) => declaration.startsWith('--'))
      .map((declaration) => {
        const colon = declaration.indexOf(':');
        return [declaration.slice(0, colon), declaration.slice(colon + 1)] as const;
      })
      .map(([name, value]) => [
        name,
        value.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim(),
      ]),
  );
}

describe('the shared image', () => {
  test('AC32 is a PNG of 1200 × 630', () => {
    expect(SHARE_IMAGE_SIZE).toEqual({ width: 1200, height: 630 });
    expect(SHARE_IMAGE_CONTENT_TYPE).toBe('image/png');
  });

  test.each(Object.entries(shareImageTokens))(
    'takes %s from the light theme of tokens.css',
    (name, value) => {
      expect(value).toBe(lightTokens().get(name));
    },
  );

  test('fades a colour of the tokens to transparent, so the gradient keeps its hue', () => {
    expect(transparent('#f4f8fc')).toBe('#f4f8fc00');
  });

  test('stays in a cache 30 seconds at most, so a new brand shows as soon as on the page (AC30)', () => {
    expect(SHARE_IMAGE_CACHE_CONTROL).toBe('public, max-age=30');
  });
});

describe('shareImageUnavailable', () => {
  test('answers 503, never cached, so that a crawler asks again', () => {
    const response = shareImageUnavailable();

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('retry-after')).toBe('60');
  });
});

// Epic PCAR-52, the route page (SEO section of the SPEC, "Ảnh chia sẻ (Open Graph)" and USR-ROUT02; Kiểm 7): the cover
// of the route at its absolute URL on the host of the web, with the size of the api and the alt of the cover; the shared
// image of the language of PCAR-8 for a route with no cover. The origin is the SITE_URL of vitest.config.ts.
describe('routeShareImage', () => {
  const SITE_IMAGES = [
    { url: 'https://site.example.test/en/opengraph-image?abc', width: 1200, height: 630 },
  ];
  const SITE_IMAGE_ALT = 'Lantern Drivers: private car with driver across Central Vietnam';
  const COVER_ALT = 'Private car route from Da Nang to Hoi An';

  test('gives the cover of the route at /media/<key>.jpg of the site, with its size and the alt of the cover', () => {
    const coverHex = '0123456789abcdef0123456789abcdef';

    expect(
      routeShareImage({
        cover: { key: coverHex, width: 2048, height: 1365 },
        coverAlt: COVER_ALT,
        siteImages: SITE_IMAGES,
        siteImageAlt: SITE_IMAGE_ALT,
      }),
    ).toEqual({
      images: [
        { url: `https://site.example.test/media/${coverHex}.jpg`, width: 2048, height: 1365 },
      ],
      alt: COVER_ALT,
    });
  });

  test('gives the shared image of the language and its alt to a route with no cover', () => {
    expect(
      routeShareImage({
        cover: null,
        coverAlt: COVER_ALT,
        siteImages: SITE_IMAGES,
        siteImageAlt: SITE_IMAGE_ALT,
      }),
    ).toEqual({ images: SITE_IMAGES, alt: SITE_IMAGE_ALT });
  });
});
