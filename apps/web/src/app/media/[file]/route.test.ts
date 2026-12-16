// @vitest-environment node
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';

import { GET } from '~/app/media/[file]/route';
import { server } from '~/testing/msw/server';

// Epic PCAR-52. The path of the images on the host of the web, /media/<key>.jpg (NFR5, NFR13, NFR14; API Contract
// "Ảnh" of the plan, Task 10). It checks the file name with ^[0-9a-f]{32}\.jpg$, then reads the bytes from
// GET /api/v1/media/{key}.jpg of the api (API_URL of vitest.config.ts), and passes on only those bytes: no path, query or
// header of the request goes to the api, and no header of the api comes back. A name of another format, or a query,
// answers 404 without calling the api; the api's 404 is a 404 cached for a minute; any other failure of the api is a
// 502 that nothing caches.

const KEY = '5eed0000000000000000000000000001';
const FILE = `${KEY}.jpg`;
const SITE = 'https://site.example.test';
const API_MEDIA_URL = 'https://api.example.test/api/v1/media/:file';

/** The bytes the api answers: the first bytes of a JPEG, enough here, since the web never decodes the image. */
const JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

const CACHE_FOR_A_YEAR = 'public, max-age=31536000, immutable';
const CACHE_FOR_A_MINUTE = 'public, max-age=60';

/** The headers of a visitor's request, none of which may reach the api. */
const VISITOR_HEADERS = {
  accept: 'image/avif,image/webp,*/*',
  'accept-language': 'ko-KR,ko;q=0.9',
  authorization: 'Bearer visitor-token',
  cookie: 'session=visitor',
  'if-none-match': '"etag-of-the-visitor"',
  range: 'bytes=0-1',
  referer: 'https://elsewhere.example.test/',
  'user-agent': 'visitor-agent/1.0',
  'x-forwarded-for': '203.0.113.7',
  'x-forwarded-host': 'evil.example.test',
};

interface ApiCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

/** Answers the image path of the api with `answer`, and keeps each request it gets. */
function apiAnswering(answer: () => Response): ApiCall[] {
  const calls: ApiCall[] = [];
  server.use(
    http.all(API_MEDIA_URL, ({ request }) => {
      calls.push({ url: request.url, method: request.method, headers: request.headers });
      return answer();
    }),
  );
  return calls;
}

/**
 * The api's answer for an image it has, with headers the api adds to every response. No Set-Cookie: MSW would keep it
 * in a cookie jar of its own and send it back on the next request, which Node's fetch never does.
 */
function apiImage(): Response {
  return new HttpResponse(JPEG_BYTES.slice().buffer, {
    status: 200,
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': CACHE_FOR_A_YEAR,
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Request-Id': 'api-request-1',
      'Strict-Transport-Security': 'max-age=31536000',
    },
  });
}

/** A GET of /media/<file> by a visitor, as Next calls the handler: the file name is the param of the route. */
function visit(
  file: string,
  { query = '', headers = {} }: { query?: string; headers?: Record<string, string> } = {},
): Promise<Response> {
  const request = new Request(`${SITE}/media/${file}${query}`, { headers });
  return GET(request, { params: Promise.resolve({ file }) });
}

describe('an image the api has', () => {
  test('answers 200 with the bytes of the api', async () => {
    apiAnswering(apiImage);

    const response = await visit(FILE);

    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(JPEG_BYTES);
  });

  test('answers image/jpeg cached for a year, with nosniff and the length of the bytes', async () => {
    apiAnswering(apiImage);

    const response = await visit(FILE);

    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect(response.headers.get('cache-control')).toBe(CACHE_FOR_A_YEAR);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-length')).toBe(String(JPEG_BYTES.byteLength));
  });

  test('passes on no header of the api, its X-Robots-Tag noindex included', async () => {
    apiAnswering(apiImage);

    const response = await visit(FILE);

    expect([...response.headers.keys()].sort()).toEqual([
      'cache-control',
      'content-length',
      'content-type',
      'x-content-type-options',
    ]);
    expect(response.headers.get('x-robots-tag')).toBeNull();
  });

  test('calls GET /api/v1/media/<key>.jpg of the api once, and nothing else', async () => {
    const calls = apiAnswering(apiImage);

    await visit(FILE);

    expect(calls.map(({ method, url }) => `${method} ${url}`)).toEqual([
      `GET https://api.example.test/api/v1/media/${FILE}`,
    ]);
  });

  test('sends the api no header of the visitor', async () => {
    const calls = apiAnswering(apiImage);

    await visit(FILE, { headers: VISITOR_HEADERS });

    const sent = calls[0]?.headers;
    expect(sent).toBeDefined();
    for (const [name, value] of Object.entries(VISITOR_HEADERS)) {
      expect(sent?.get(name), name).not.toBe(value);
    }
    for (const name of [
      'authorization',
      'cookie',
      'range',
      'referer',
      'if-none-match',
      'x-forwarded-for',
    ]) {
      expect(sent?.has(name), name).toBe(false);
    }
  });
});

describe('a file name of another format or a query', () => {
  test.each([
    ['a parent folder', '../x.jpg'],
    ['an encoded parent folder', '..%2Fx.jpg'],
    ['a decoded parent folder before a valid name', `../${FILE}`],
    ['an uppercase key', `${KEY.toUpperCase()}.jpg`],
    ['a key of 31 digits', `${KEY.slice(1)}.jpg`],
    ['a key of 33 digits', `0${KEY}.jpg`],
    ['an uppercase extension', `${KEY}.JPG`],
    ['another extension', `${KEY}.png`],
  ])('answers 404 for %s without calling the api', async (_case, file) => {
    const calls = apiAnswering(apiImage);

    const response = await visit(file);

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe(CACHE_FOR_A_MINUTE);
    expect(calls).toEqual([]);
  });

  test.each([
    ['a query', '?w=640'],
    ['a query of the path of the api', '?path=/actuator/env'],
    ['an empty query', '?'],
  ])('answers 404 for a valid name with %s, without calling the api', async (_case, query) => {
    const calls = apiAnswering(apiImage);

    const response = await visit(FILE, { query });

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe(CACHE_FOR_A_MINUTE);
    expect(calls).toEqual([]);
  });

  test('answers 404 with no body and no image type', async () => {
    apiAnswering(apiImage);

    const response = await visit('../x.jpg');

    expect(response.headers.get('content-type')).toBeNull();
    expect(await response.text()).toBe('');
  });
});

describe('an image the api does not have', () => {
  test('answers 404 cached for a minute when the api answers 404', async () => {
    apiAnswering(() => HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 }));

    const response = await visit(FILE);

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe(CACHE_FOR_A_MINUTE);
    expect(response.headers.get('content-type')).toBeNull();
    expect(await response.text()).toBe('');
  });
});

describe('a failure of the api', () => {
  test.each([
    ['500', () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 })],
    ['503', () => HttpResponse.json({ code: 'IMAGE_STORAGE_UNAVAILABLE' }, { status: 503 })],
    ['200 with HTML', () => HttpResponse.text('<html></html>', { status: 200 })],
    ['a network error', () => HttpResponse.error()],
  ])('answers 502 that nothing caches when the api answers %s', async (_case, answer) => {
    apiAnswering(answer);

    const response = await visit(FILE);

    expect(response.status).toBe(502);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-type')).toBeNull();
    expect(await response.text()).toBe('');
  });
});
