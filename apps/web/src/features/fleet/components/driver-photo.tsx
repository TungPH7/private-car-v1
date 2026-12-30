import {
  driverPhotoPath,
  type DriverPhotoSize,
  SMALL_PHOTO_PX,
} from '~/lib/fleet/driver-photo-url';
import { type ImageRef } from '~/lib/routes/route-schema';

import styles from './driver-photo.module.css';

export interface DriverPhotoProps {
  readonly photo: ImageRef;
  /** `large` for a profile, `small` for a round photo (NFR3). */
  readonly size: DriverPhotoSize;
  /** The first name of the driver, or `''` beside the name itself. */
  readonly alt: string;
  readonly className?: string | undefined;
  /** The one photo of the page that loads first, with `fetchpriority="high"` (NFR3); every other one is lazy. */
  readonly priority?: boolean;
}

/**
 * The portrait of a driver (USR-FLT01.9, USR-FLT02.2, .3): a plain image of `/driver-photos/`, already in the two sizes
 * the web shows. Never `next/image`: its cache would go on serving the photo of a driver who no longer shows (NFR9).
 */
export function DriverPhoto({ photo, size, alt, className, priority = false }: DriverPhotoProps) {
  const { width, height } =
    size === 'small' ? { width: SMALL_PHOTO_PX, height: SMALL_PHOTO_PX } : photo;

  return (
    <picture className={styles.picture}>
      <img
        src={driverPhotoPath(photo.key, size)}
        alt={alt}
        width={width}
        height={height}
        className={className}
        {...(priority ? { loading: 'eager', fetchPriority: 'high' } : { loading: 'lazy' })}
      />
    </picture>
  );
}
