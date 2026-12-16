import type { NextConfig } from 'next';

// The `images` block of next.config.ts (NFR5, NFR14 of the SPEC of PCAR-52; section "Ảnh" of its plan, "next/image").
// A plain file with no dependency and no `~` import, as the config compiler of Next does not apply the `paths` of
// tsconfig (see security-headers.ts).

type ImagesConfig = NonNullable<NextConfig['images']>;

/** A year in seconds. */
const ONE_YEAR_SECONDS = 31_536_000;

export const imagesConfig: ImagesConfig = {
  // Only the images on the host of the web, at the path of src/app/media/[file]/route.ts, with no query: next/image
  // answers 400 to any other local path. The browser only ever sees /_next/image and /media, so the CSP keeps
  // `img-src 'self'`.
  localPatterns: [{ pathname: '/media/**', search: '' }],
  // No remote host at all: not the bucket, S3 or the api, and no longer the picsum.photos of the template. Next 16 does
  // not optimize images of a private IP address either, so the internal URL of the api cannot be a source.
  remotePatterns: [],
  // WebP only: AVIF costs the CPU of the VPS many times more to make, and the cache of optimized images is lost with
  // every deploy.
  formats: ['image/webp'],
  // The key of an image changes when the image changes, so an optimized image never goes stale.
  minimumCacheTTL: ONE_YEAR_SECONDS,
  // No SVG, the default of Next, written down so that no one turns it on by accident.
  dangerouslyAllowSVG: false,
};
