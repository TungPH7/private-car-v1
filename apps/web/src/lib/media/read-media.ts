import 'server-only';

import { env } from '~/config/env/server';
import { logger } from '~/lib/logger/app-logger';
import { MEDIA_EXTENSION } from '~/lib/media/media-url';

/** The folder of the images of the api (API Contract "Ảnh" of the plan of PCAR-52), open without a token. */
export const API_MEDIA_PATH = '/api/v1/media/';

/**
 * How long the web waits for the bytes of one image. The api reads a stored object of a few hundred KB from S3, well
 * within a second; the wait only bounds a hung connection, so a request of the web never hangs with it.
 */
export const MEDIA_TIMEOUT_MS = 10_000;

/** The only type of the images of the api. */
const JPEG_MEDIA_TYPE = 'image/jpeg';

const HTTP_NOT_FOUND = 404;

/** The bytes of an image, or why there are none: the api has no such image, or the api failed. */
export type MediaRead =
  | { readonly status: 'found'; readonly bytes: ArrayBuffer }
  | { readonly status: 'not-found' }
  | { readonly status: 'failed' };

const NOT_FOUND: MediaRead = { status: 'not-found' };
const FAILED: MediaRead = { status: 'failed' };

/** Whether a Content-Type is that of a JPEG, with or without parameters. */
function isJpeg(contentType: string | null): boolean {
  const mediaType = contentType?.split(';')[0]?.trim().toLowerCase();
  return mediaType === JPEG_MEDIA_TYPE;
}

/**
 * Lets go of a body the web does not read, so the connection to the api is free again. Not awaited: the answer of the
 * web does not wait on it, and an error of it changes nothing.
 */
function discardBody(response: Response): void {
  response.body?.cancel().catch(() => undefined);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function failed(key: string, status: number | null, error?: unknown): MediaRead {
  logger.warn('media.read-failed', {
    key,
    status,
    ...(error === undefined ? {} : { error: messageOf(error) }),
  });
  return FAILED;
}

/**
 * Reads the bytes of one image from `GET /api/v1/media/{key}.jpg` of the api (NFR9, NFR14). The key must have the
 * format `mediaKeyOf()` checks.
 */
export function readMedia(key: string, timeoutMs: number = MEDIA_TIMEOUT_MS): Promise<MediaRead> {
  return readApiJpeg(`${API_MEDIA_PATH}${key}${MEDIA_EXTENSION}`, key, timeoutMs);
}

/**
 * Reads the bytes of one JPEG of the api at `path`, made only of parts whose format the caller has checked: the request
 * carries nothing of the visitor's request, no header, query or path of it. `key` names the image in the log.
 *
 * - 200 with `image/jpeg`: `found`, with the whole body, so a body cut short is never served as a complete image.
 * - 404: `not-found`.
 * - Any other answer, a 200 of another type, a redirect, which the web does not follow, a network error, or no whole
 *   answer within `timeoutMs`: `failed`, logged as a warning with the key and the status, never with bytes.
 */
export async function readApiJpeg(
  path: string,
  key: string,
  timeoutMs: number = MEDIA_TIMEOUT_MS,
): Promise<MediaRead> {
  let response: Response;
  try {
    response = await fetch(`${env.API_URL}${path}`, {
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    return failed(key, null, error);
  }

  if (response.status === HTTP_NOT_FOUND) {
    discardBody(response);
    return NOT_FOUND;
  }
  if (!response.ok || !isJpeg(response.headers.get('content-type'))) {
    discardBody(response);
    return failed(key, response.status);
  }

  try {
    return { status: 'found', bytes: await response.arrayBuffer() };
  } catch (error) {
    return failed(key, response.status, error);
  }
}
