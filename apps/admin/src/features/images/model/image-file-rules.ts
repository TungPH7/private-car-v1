import { isApiError } from '@/lib/api/api-error';

// The rules of an image field (AC41; NFR13 and the API Contract "Ảnh" of docs/specs/PCAR-52/plan.md), framework-free:
// what the field accepts before it sends a file, and what it says of a refused upload. The api checks again, from the
// bytes of the file: a file named .jpg that is a WebP passes here and gets IMAGE_TYPE_UNSUPPORTED there.

/** The types of the file picker, and the only ones the field sends: JPEG and PNG. */
export const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png';

const ACCEPTED = new Set(ACCEPTED_IMAGE_TYPES.split(','));

/** 10 MB as Spring counts it (spring.servlet.multipart.max-file-size: 10MB), 10 × 2^20 bytes. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** What is wrong with an image: the field turns each into its words, in the language of the admin. */
export const IMAGE_ERROR = {
  /** Not a JPEG or a PNG, here or at the api: one error, one message (sa, comment 11026 on PCAR-52). */
  typeUnsupported: 'typeUnsupported',
  /** Above 10 MB, here, or a 413 of the api or of the Caddy of the admin. */
  tooLarge: 'tooLarge',
  dimensionsTooLarge: 'dimensionsTooLarge',
  unreadable: 'unreadable',
  forbidden: 'forbidden',
  /** The storage of the images is down, or the api waited too long for its turn: nothing was stored. */
  unavailable: 'unavailable',
  /** The api no longer has the image, as one left unsaved for 24 hours (NFR20): choose it again. */
  gone: 'gone',
  /** No answer, or one the contract does not name. */
  failed: 'failed',
} as const;

export type ImageErrorCode = (typeof IMAGE_ERROR)[keyof typeof IMAGE_ERROR];

const HTTP_BAD_REQUEST = 400;
const HTTP_FORBIDDEN = 403;
const HTTP_PAYLOAD_TOO_LARGE = 413;
const HTTP_SERVICE_UNAVAILABLE = 503;

/** The `code` of each 400 of POST /api/v1/admin/images. */
const API_CODES = new Map<string, ImageErrorCode>([
  ['IMAGE_TYPE_UNSUPPORTED', IMAGE_ERROR.typeUnsupported],
  ['IMAGE_DIMENSIONS_TOO_LARGE', IMAGE_ERROR.dimensionsTooLarge],
  ['IMAGE_UNREADABLE', IMAGE_ERROR.unreadable],
]);

/** Why `file` is not sent, or null when it may be. The type comes first, as a wrong type is the first thing to fix. */
export function checkImageFile(file: File): ImageErrorCode | null {
  if (!ACCEPTED.has(file.type)) return IMAGE_ERROR.typeUnsupported;
  if (file.size > MAX_IMAGE_BYTES) return IMAGE_ERROR.tooLarge;
  return null;
}

/** What the field says of a failed upload, or null for one it stopped itself, as when another image was chosen. */
export function imageErrorOf(error: unknown): ImageErrorCode | null {
  if (!isApiError(error)) return IMAGE_ERROR.failed;
  if (error.kind === 'canceled') return null;
  if (error.status === HTTP_PAYLOAD_TOO_LARGE) return IMAGE_ERROR.tooLarge;
  if (error.status === HTTP_FORBIDDEN) return IMAGE_ERROR.forbidden;
  if (error.status === HTTP_SERVICE_UNAVAILABLE) return IMAGE_ERROR.unavailable;
  if (error.status === HTTP_BAD_REQUEST && error.code !== undefined)
    return API_CODES.get(error.code) ?? IMAGE_ERROR.failed;
  return IMAGE_ERROR.failed;
}
