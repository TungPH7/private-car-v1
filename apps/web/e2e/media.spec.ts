import { type APIRequestContext, expect } from '@playwright/test';

import { test } from './support/fixtures';

// Epic PCAR-52 (Task PCAR-62). The images of the web: /media/<key>.jpg on the host of the web reads the bytes from
// GET /api/v1/media/{key}.jpg of the api, and next/image optimizes only those (NFR5, NFR13, NFR14; API Contract "Ảnh"
// and section "Ảnh" of the plan). Read on the responses the server sends, as a browser or a crawler reads them.
//
// The tests of the seed images (PCAR-61) are tagged @local: they need an api with the data of the dev profile, which
// the apps this machine starts have, and Staging and Production do not. The tests of the refusals need no image, and run
// on every environment too.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
/** The api the web of this machine reads (API_URL of apps.web.env in project.yaml, moved by the lane). */
const LOCAL_API_URL = `http://localhost:${3001 + OFFSET}`;

/** The cover of the seed route Da Nang → Hoi An (R__seed_dev_routes.sql of the api). */
const SEED_KEY = '5eed0000000000000000000000000001';
/** A key of the right format that no image has. */
const UNKNOWN_KEY = '0000000000000000000000000000dead';

const CACHE_FOR_A_YEAR = 'public, max-age=31536000, immutable';
const CACHE_FOR_A_MINUTE = 'public, max-age=60';
const JPEG_START = [0xff, 0xd8, 0xff];

/** The URL /_next/image gives a width of an image of the web, as next/image writes it in a srcset. */
function optimizedUrl(source: string, width = 640): string {
  return `/_next/image?url=${encodeURIComponent(source)}&w=${width}&q=75`;
}

async function bodyOf(request: APIRequestContext, url: string): Promise<Buffer> {
  const response = await request.get(url, { maxRedirects: 0 });
  expect(response.status(), url).toBe(200);
  return response.body();
}

test.describe('the seed images through the api @local', () => {
  test('NFR5 /media/<key>.jpg answers the bytes of the api as image/jpeg, cached for a year', async ({
    request,
  }) => {
    const fromApi = await bodyOf(request, `${LOCAL_API_URL}/api/v1/media/${SEED_KEY}.jpg`);

    const response = await request.get(`/media/${SEED_KEY}.jpg`, { maxRedirects: 0 });
    const body = await response.body();

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/jpeg');
    expect(response.headers()['cache-control']).toBe(CACHE_FOR_A_YEAR);
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    expect([...body.subarray(0, JPEG_START.length)]).toEqual(JPEG_START);
    expect(body.equals(fromApi)).toBe(true);
  });

  test('NFR5 /media/<key>.jpg has no X-Robots-Tag noindex with the indexing flag on, while the api has one', async ({
    request,
  }) => {
    const fromApi = await request.get(`${LOCAL_API_URL}/api/v1/media/${SEED_KEY}.jpg`);
    const apiRobots = fromApi.headers()['x-robots-tag'];

    const response = await request.get(`/media/${SEED_KEY}.jpg`, { maxRedirects: 0 });

    expect(apiRobots).toContain('noindex');
    expect(response.status()).toBe(200);
    expect(response.headers()['x-robots-tag']).toBeUndefined();
  });

  test('NFR5 HEAD of /media/<key>.jpg answers the headers of the image without its bytes', async ({
    request,
  }) => {
    const response = await request.head(`/media/${SEED_KEY}.jpg`, { maxRedirects: 0 });

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/jpeg');
    expect(response.headers()['cache-control']).toBe(CACHE_FOR_A_YEAR);
    expect((await response.body()).length).toBe(0);
  });

  test('NFR14 /_next/image serves a seed image of /media as WebP', async ({ request }) => {
    const response = await request.get(optimizedUrl(`/media/${SEED_KEY}.jpg`), {
      headers: { accept: 'image/avif,image/webp,image/apng,*/*;q=0.8' },
      maxRedirects: 0,
    });

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/webp');
    expect((await response.body()).subarray(8, 12).toString('ascii')).toBe('WEBP');
  });
});

test.describe('the refusals of /media', () => {
  test('NFR14 /media/<key>.jpg answers 404 cached for a minute when the api has no such image', async ({
    request,
  }) => {
    const response = await request.get(`/media/${UNKNOWN_KEY}.jpg`, { maxRedirects: 0 });

    expect(response.status()).toBe(404);
    expect(response.headers()['cache-control']).toBe(CACHE_FOR_A_MINUTE);
    expect(response.headers()['content-type']).toBeUndefined();
  });

  for (const [name, path] of [
    ['an encoded parent folder', '/media/..%2Fx.jpg'],
    ['an encoded parent folder of dots', '/media/%2E%2E%2Fx.jpg'],
    ['an uppercase key', `/media/${SEED_KEY.toUpperCase()}.jpg`],
    ['a key of 31 digits', `/media/${SEED_KEY.slice(1)}.jpg`],
    ['a query', `/media/${SEED_KEY}.jpg?w=640`],
    ['another extension', `/media/${SEED_KEY}.png`],
  ] as const) {
    test(`NFR14 /media answers 404 cached for a minute for ${name}`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });

      expect(response.status()).toBe(404);
      expect(response.headers()['cache-control']).toBe(CACHE_FOR_A_MINUTE);
    });
  }

  test('NFR14 /media/../x.jpg does not reach the folder above /media', async ({ request }) => {
    const response = await request.get('/media/../x.jpg', { maxRedirects: 0 });

    expect(response.status()).toBe(404);
    expect(response.headers()['content-type'] ?? '').not.toContain('image/jpeg');
  });
});

test.describe('the refusals of /_next/image', () => {
  for (const [name, source] of [
    ['a remote host, the picsum.photos of the template', 'https://picsum.photos/640/480'],
    ['a path of the api', '/api/v1/media/5eed0000000000000000000000000001.jpg'],
    ['a path of the web outside /media', '/icon.svg'],
    ['an image of /media with a query', `/media/${SEED_KEY}.jpg?v=2`],
  ] as const) {
    test(`NFR14 /_next/image answers 400 for ${name}`, async ({ request }) => {
      const response = await request.get(optimizedUrl(source), { maxRedirects: 0 });

      expect(response.status()).toBe(400);
    });
  }
});
