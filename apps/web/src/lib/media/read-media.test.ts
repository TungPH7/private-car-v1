// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, test, vi } from 'vitest';

import { readMedia } from '~/lib/media/read-media';
import { logger } from '~/lib/logger/app-logger';
import { server } from '~/testing/msw/server';

// Epic PCAR-52. The bytes of one image, read from the api for the path /media/<key>.jpg of the web (NFR9, NFR14; API
// Contract "Ảnh" of the plan): `GET /api/v1/media/{key}.jpg` on the API_URL of the server (vitest.config.ts). The api
// answers 404 for a key it does not have; any other failure, a slow api included, is `failed`, which the web answers
// with 502. A body that is not a JPEG is a failure too: the web would cache it for a year as an image.

const KEY = '5eed0000000000000000000000000001';
const API_MEDIA_URL = 'https://api.example.test/api/v1/media/:file';

/** The first bytes of a JPEG (SOI, then APP0), enough for the web: it never decodes the image. */
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

function jpegResponse(): HttpResponse<ArrayBuffer> {
  return new HttpResponse(JPEG_BYTES.slice().buffer, {
    status: 200,
    headers: { 'Content-Type': 'image/jpeg' },
  });
}

/** Answers the image path of the api with `answer`, and keeps the URL of each request it gets. */
function apiAnswering(answer: () => Response | Promise<Response>): string[] {
  const urls: string[] = [];
  server.use(
    http.get(API_MEDIA_URL, async ({ request }) => {
      urls.push(request.url);
      return answer();
    }),
  );
  return urls;
}

describe('an image the api has', () => {
  test('reads the bytes from GET /api/v1/media/<key>.jpg of the api, once', async () => {
    const urls = apiAnswering(jpegResponse);

    const read = await readMedia(KEY);

    expect(urls).toEqual([`https://api.example.test/api/v1/media/${KEY}.jpg`]);
    expect(read.status).toBe('found');
    expect(read.status === 'found' && new Uint8Array(read.bytes)).toEqual(JPEG_BYTES);
  });

  test('takes image/jpeg with parameters as a JPEG', async () => {
    apiAnswering(
      () =>
        new HttpResponse(JPEG_BYTES.slice().buffer, {
          headers: { 'Content-Type': 'Image/JPEG; charset=binary' },
        }),
    );

    const read = await readMedia(KEY);

    expect(read.status).toBe('found');
  });
});

describe('an image the api does not have', () => {
  test('is not-found when the api answers 404', async () => {
    apiAnswering(() => HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 }));

    await expect(readMedia(KEY)).resolves.toEqual({ status: 'not-found' });
  });

  test('logs nothing: a missing image is no failure of the api', async () => {
    apiAnswering(() => new HttpResponse(null, { status: 404 }));
    const warn = vi.spyOn(logger, 'warn');

    await readMedia(KEY);

    expect(warn).not.toHaveBeenCalled();
  });
});

describe('a failure of the api', () => {
  test.each([
    ['500', 500],
    ['503 IMAGE_STORAGE_UNAVAILABLE', 503],
    ['400 of its firewall', 400],
    ['401', 401],
    ['403', 403],
  ])('is failed when the api answers %s', async (_case, status) => {
    apiAnswering(() => HttpResponse.json({ code: 'ERROR' }, { status }));

    await expect(readMedia(KEY)).resolves.toEqual({ status: 'failed' });
  });

  test('is failed when the api answers 200 with a body that is no JPEG', async () => {
    apiAnswering(() => HttpResponse.text('<html>not an image</html>', { status: 200 }));

    await expect(readMedia(KEY)).resolves.toEqual({ status: 'failed' });
  });

  test('is failed when the api answers 200 without a Content-Type', async () => {
    apiAnswering(() => new HttpResponse(JPEG_BYTES.slice().buffer, { status: 200 }));

    await expect(readMedia(KEY)).resolves.toEqual({ status: 'failed' });
  });

  test('is failed when the api answers with a redirect, which the web does not follow', async () => {
    const urls = apiAnswering(
      () =>
        new HttpResponse(null, {
          status: 302,
          headers: { Location: 'https://elsewhere.example.test/x.jpg' },
        }),
    );

    await expect(readMedia(KEY)).resolves.toEqual({ status: 'failed' });
    expect(urls).toHaveLength(1);
  });

  test('is failed when the api cannot be reached', async () => {
    apiAnswering(() => HttpResponse.error());

    await expect(readMedia(KEY)).resolves.toEqual({ status: 'failed' });
  });

  test('is failed when the api does not answer within the timeout', async () => {
    apiAnswering(async () => {
      await delay(200);
      return jpegResponse();
    });

    await expect(readMedia(KEY, 20)).resolves.toEqual({ status: 'failed' });
  });

  test('is failed when the body of the image breaks off, so a part of an image is never served', async () => {
    apiAnswering(
      () =>
        new HttpResponse(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(JPEG_BYTES.slice(0, 4));
              controller.error(new Error('connection reset'));
            },
          }),
          { status: 200, headers: { 'Content-Type': 'image/jpeg' } },
        ),
    );
    const warn = vi.spyOn(logger, 'warn');

    await expect(readMedia(KEY)).resolves.toEqual({ status: 'failed' });
    const [message, fields] = warn.mock.calls[0] ?? [];
    expect(message).toBe('media.read-failed');
    expect(fields).toMatchObject({ key: KEY, status: 200 });
    expect(typeof fields?.error).toBe('string');
  });

  test('logs a warning with the key and the status, never the bytes', async () => {
    apiAnswering(() => HttpResponse.json({ code: 'ERROR' }, { status: 503 }));
    const warn = vi.spyOn(logger, 'warn');

    await readMedia(KEY);

    expect(warn).toHaveBeenCalledWith('media.read-failed', { key: KEY, status: 503 });
  });
});
