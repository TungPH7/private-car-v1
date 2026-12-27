// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { imagesConfig } from '~/config/images';
import { mediaPath } from '~/lib/media/media-path';

// Epic PCAR-52. The `images` block of next.config.ts (NFR5, NFR14; section "Ảnh" of the plan, "next/image"): next/image
// optimizes the images on the host of the web only, at /media/** with no query, and no remote host, SVG or AVIF.

const KEY = '5eed0000000000000000000000000001';

/** Whether a path matches a pathname glob of next/image whose only wildcard is a trailing `/**`. */
function matchesTrailingGlob(path: string, glob: string): boolean {
  return glob.endsWith('/**') && path.startsWith(glob.slice(0, -'**'.length));
}

describe('NFR14 the images next/image optimizes', () => {
  test('are the paths of /media/** with no query, and no other local path', () => {
    expect(imagesConfig.localPatterns).toEqual([{ pathname: '/media/**', search: '' }]);
  });

  test('include the path media-url.ts gives an image', () => {
    const [pattern] = imagesConfig.localPatterns ?? [];

    expect(pattern && matchesTrailingGlob(mediaPath(KEY), pattern.pathname ?? '')).toBe(true);
  });

  test('come from no remote host: no bucket, S3 or api, and not the picsum.photos of the template', () => {
    expect(imagesConfig.remotePatterns).toEqual([]);
  });

  test('are never SVG', () => {
    expect(imagesConfig.dangerouslyAllowSVG).toBe(false);
  });
});

describe('NFR5 the images next/image serves', () => {
  test('are WebP only, not AVIF, which costs the CPU of the VPS many times more to make', () => {
    expect(imagesConfig.formats).toEqual(['image/webp']);
  });

  test('are cached for a year, since the key of an image changes when the image changes', () => {
    expect(imagesConfig.minimumCacheTTL).toBe(31_536_000);
  });
});
