// @vitest-environment node
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';

import { GET } from '~/app/driver-photos/[file]/route';
import { server } from '~/testing/msw/server';

// Epic PCAR-154. The portraits of the drivers on the host of the web, /driver-photos/<key>-<size>.jpg (NFR9; API
// Contract "Ảnh chân dung" of the plan). The api checks on every read that the driver shows and agrees, so the web keeps
// no copy: it passes on the bytes with the same status and the same Cache-Control, an hour in the browser alone. A name
// of another format, or a query, answers 404 without calling the api; a failure of the api is a 502 nothing caches.

const KEY = '5eed0000000000000000000000000001';
const API_PHOTO_URL = 'https://api.example.test/api/v1/driver-photos/:file';

/** The first bytes of a JPEG: the web never decodes the image. */
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

/** Answers the photo path of the api with `answer`, and keeps each request it gets. */
function apiAnswering(answer: () => Response): Request[] {
  const calls: Request[] = [];
  server.use(
    http.all(API_PHOTO_URL, ({ request }) => {
      calls.push(request);
      return answer();
    }),
  );
  return calls;
}

const apiPhoto = () =>
  new HttpResponse(JPEG_BYTES.slice().buffer, {
    headers: { 'Content-Type': 'image/jpeg', 'X-Request-Id': 'api-request-1' },
  });

/** A GET of /driver-photos/<file> by a visitor, as Next calls the handler. */
function visit(file: string, query = '', headers: Record<string, string> = {}): Promise<Response> {
  const request = new Request(`https://site.example.test/driver-photos/${file}${query}`, {
    headers,
  });
  return GET(request, { params: Promise.resolve({ file }) });
}

describe('the photo of a driver who shows', () => {
  test.each(['small', 'large'])('NFR9 answers the %s bytes of the api', async (size) => {
    const calls = apiAnswering(apiPhoto);

    const response = await visit(`${KEY}-${size}.jpg`);

    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(JPEG_BYTES);
    expect(calls.map(({ method, url }) => `${method} ${url}`)).toEqual([
      `GET https://api.example.test/api/v1/driver-photos/${KEY}-${size}.jpg`,
    ]);
  });

  test('NFR9 is kept an hour at most, by the browser alone, and stays out of image search', async () => {
    apiAnswering(apiPhoto);

    const response = await visit(`${KEY}-large.jpg`);

    expect(Object.fromEntries(response.headers)).toEqual({
      'cache-control': 'private, max-age=3600',
      'content-type': 'image/jpeg',
      'x-content-type-options': 'nosniff',
      'x-robots-tag': 'noindex',
    });
  });

  test('sends the api no header of the visitor', async () => {
    const calls = apiAnswering(apiPhoto);

    await visit(`${KEY}-small.jpg`, '', {
      authorization: 'Bearer visitor',
      cookie: 'session=visitor',
    });

    expect(calls[0]?.headers.has('authorization')).toBe(false);
    expect(calls[0]?.headers.has('cookie')).toBe(false);
  });
});

/** The headers of every answer with no photo. */
const NO_PHOTO_HEADERS = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };

describe('no photo', () => {
  test('AC17 answers 404 that nothing keeps once the api answers 404, as for a hidden driver', async () => {
    apiAnswering(() => HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 }));

    const response = await visit(`${KEY}-small.jpg`);

    expect(response.status).toBe(404);
    expect(Object.fromEntries(response.headers)).toMatchObject(NO_PHOTO_HEADERS);
    expect(await response.text()).toBe('');
  });

  test.each([
    ['a name with no size', `${KEY}.jpg`, ''],
    ['another size', `${KEY}-medium.jpg`, ''],
    ['a parent folder', '../x.jpg', ''],
    ['a query', `${KEY}-small.jpg`, '?w=640'],
  ])('answers 404 for %s without calling the api', async (_case, file, query) => {
    const calls = apiAnswering(apiPhoto);

    const response = await visit(file, query);

    expect(response.status).toBe(404);
    expect(Object.fromEntries(response.headers)).toMatchObject(NO_PHOTO_HEADERS);
    expect(calls).toEqual([]);
  });

  test.each([
    ['500', () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 })],
    ['200 with HTML', () => HttpResponse.text('<html></html>')],
    ['a network error', () => HttpResponse.error()],
  ])('answers 502 that nothing keeps when the api answers %s', async (_case, answer) => {
    apiAnswering(answer);

    const response = await visit(`${KEY}-large.jpg`);

    expect(response.status).toBe(502);
    expect(Object.fromEntries(response.headers)).toMatchObject(NO_PHOTO_HEADERS);
  });
});
