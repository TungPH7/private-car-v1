import Image from 'next/image';

import { mediaPath } from '~/lib/media/media-path';
// A type import: the app chooser loads this file in the browser, and the schema file runs Zod, which is server-only.
import type { ImageRef } from '~/lib/routes/route-schema';

import styles from './media-image.module.css';

export interface MediaImageProps {
  /** The image of the api, or `null` for a route or a place without one. */
  readonly image: ImageRef | null;
  /** The text alternative; `''` for a decorative image, such as the photo of a stop beside its name. */
  readonly alt: string;
  /** How wide the image shows on each screen size, from which the browser picks a width of the `srcset`. */
  readonly sizes: string;
  /** The class of the box: it sizes the image and the placeholder alike, so both have the same ratio. */
  readonly className?: string | undefined;
  /**
   * The one image of a page that loads first (NFR5): the cover of a route page, or the image of the first card of the
   * route list. It has `fetchpriority="high"` and is not lazy; every other image is lazy.
   */
  readonly priority?: boolean;
  /**
   * Loads at once, not lazy, with no fetch priority: the image of the second card of the route list. The SEO section of
   * the SPEC of PCAR-52 makes the cards lazy from the third one on, and gives `fetchpriority="high"` to the first one
   * only. Ignored with `priority`.
   */
  readonly eager?: boolean;
  /** Runs when the image does not load, for a client component that shows something else then. */
  readonly onError?: () => void;
}

/** How the image loads: first and with high priority, at once, or lazy, the default of next/image. */
function loadingOf(
  priority: boolean,
  eager: boolean,
): { loading?: 'eager'; fetchPriority?: 'high' } {
  if (priority) return { loading: 'eager', fetchPriority: 'high' };
  return eager ? { loading: 'eager' } : {};
}

/**
 * An image of the api on the web (NFR5, NFR14 of the SPEC of PCAR-52; section "Ảnh" of its plan, "next/image").
 *
 * The browser gets it from `/_next/image` of the web, which reads `/media/<key>.jpg` of the same host and serves WebP
 * in the widths `sizes` calls for. The `width` and `height` of the api are always there, so the page does not shift.
 * Without an image, the box shows the `ld-photo` placeholder, which assistive technology does not read.
 */
export function MediaImage({
  image,
  alt,
  sizes,
  className,
  priority = false,
  eager = false,
  onError,
}: MediaImageProps) {
  if (image === null) {
    const classes = [styles.photo, className].filter(Boolean).join(' ');
    return <span className={classes} aria-hidden="true" />;
  }

  return (
    <Image
      src={mediaPath(image.key)}
      alt={alt}
      width={image.width}
      height={image.height}
      sizes={sizes}
      className={className}
      {...(onError === undefined ? {} : { onError })}
      {...loadingOf(priority, eager)}
    />
  );
}
