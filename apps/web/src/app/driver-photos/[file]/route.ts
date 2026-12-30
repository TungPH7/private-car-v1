import { driverPhotoFile, driverPhotoOf } from '~/lib/fleet/driver-photo-url';
import { readApiJpeg } from '~/lib/media/read-media';

/**
 * The portraits of the drivers: `GET /driver-photos/{key}-{small|large}.jpg` (NFR9 of the SPEC of PCAR-154; API Contract
 * "Ảnh chân dung" of its plan).
 *
 * - The api checks on every read that the driver shows and still agrees, so the web asks it every time and keeps no copy:
 *   the link of a hidden driver answers 404 at once. The browser of the visitor keeps a photo for an hour at most.
 * - A file name of another format, or a query, answers 404 and never reaches the api, as for `/media/`.
 * - Every answer has `X-Robots-Tag: noindex`: an image search would keep a copy the web cannot take back.
 */

const NO_INDEX = { 'X-Robots-Tag': 'noindex' } as const;

const PHOTO_HEADERS = {
  ...NO_INDEX,
  'Content-Type': 'image/jpeg',
  'Cache-Control': 'private, max-age=3600',
  'X-Content-Type-Options': 'nosniff',
} as const;

const NO_PHOTO_HEADERS = { ...NO_INDEX, 'Cache-Control': 'no-store' } as const;

/** The folder of the portraits of the api. */
const API_DRIVER_PHOTO_PATH = '/api/v1/driver-photos/';

const noPhoto = (status: 404 | 502) => new Response(null, { status, headers: NO_PHOTO_HEADERS });

export async function GET(
  request: Request,
  { params }: { params: Promise<{ file: string }> },
): Promise<Response> {
  const photo = driverPhotoOf((await params).file);
  if (photo === null || new URL(request.url).search !== '') return noPhoto(404);

  const { key, size } = photo;
  const read = await readApiJpeg(`${API_DRIVER_PHOTO_PATH}${driverPhotoFile(key, size)}`, key);
  if (read.status === 'found') {
    return new Response(read.bytes, { status: 200, headers: PHOTO_HEADERS });
  }
  return noPhoto(read.status === 'not-found' ? 404 : 502);
}
