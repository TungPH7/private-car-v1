/**
 * The URL of the portrait of a driver on the web (NFR9 of the SPEC of PCAR-154; API Contract "Ảnh chân dung" of its
 * plan): `/driver-photos/<key>-<size>.jpg`, served by `src/app/driver-photos/[file]/route.ts`. Apart from `/media/`,
 * because a portrait is not public for good: it is never cached by the web, never goes through `next/image`, whose cache
 * outlives the image, and is never an `og:image` or a part of the JSON-LD.
 */

/** The folder of the portraits on the host of the web. */
const DRIVER_PHOTO_PATH_PREFIX = '/driver-photos/';

/** `large` is 840 px wide at most, for a profile; `small` is 216 × 216 px, for a round photo. */
export type DriverPhotoSize = 'small' | 'large';

/** The width and height of the small version, in pixels. */
export const SMALL_PHOTO_PX = 216;

/** A file of the folder: 32 lowercase hex digits, the key of the api, then one of the two sizes. */
const DRIVER_PHOTO_FILE_PATTERN = /^([0-9a-f]{32})-(small|large)\.jpg$/;

/** The file name of a portrait, the same on the web and on the api. */
export function driverPhotoFile(key: string, size: DriverPhotoSize): string {
  return `${key}-${size}.jpg`;
}

/** The path of a portrait on the host of the web. */
export function driverPhotoPath(key: string, size: DriverPhotoSize): string {
  return `${DRIVER_PHOTO_PATH_PREFIX}${driverPhotoFile(key, size)}`;
}

/** What a file name of the folder asks for, or `null` for a name of any other format, which never reaches the api. */
export function driverPhotoOf(file: string): { key: string; size: DriverPhotoSize } | null {
  const [name, key, size] = DRIVER_PHOTO_FILE_PATTERN.exec(file) ?? [];
  // `$` without the m flag matches at the very end only, so a trailing new line is refused.
  return name === file && key !== undefined && (size === 'small' || size === 'large')
    ? { key, size }
    : null;
}
