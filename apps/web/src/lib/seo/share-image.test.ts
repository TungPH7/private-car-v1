// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, test } from 'vitest';

import {
  SHARE_IMAGE_CACHE_CONTROL,
  SHARE_IMAGE_CONTENT_TYPE,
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
