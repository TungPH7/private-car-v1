// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// Epic PCAR-52. The URL of an image on the web (NFR5, NFR14; section "Ảnh" of the plan, "Đọc ảnh"): one fixed path on
// the host of the web per key, `/media/<key>.jpg`, which HTML uses as it is, and its absolute form on the SITE_URL of
// the server, which `og:image` and the `ImageObject` of JSON-LD use (SEO section of the SPEC, USR-ROUT02). Never a URL of
// the bucket or of the api. The env object reads process.env when the module loads, so each test loads it again.

const KEY = '5eed0000000000000000000000000001';

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('API_URL', 'https://api.example.test');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function loadMediaUrl(siteUrl = 'https://site.example.test') {
  vi.stubEnv('SITE_URL', siteUrl);
  return import('~/lib/media/media-url');
}

describe('mediaPath', () => {
  test('is /media/<key>.jpg on the host of the web', async () => {
    const { mediaPath } = await loadMediaUrl();

    expect(mediaPath(KEY)).toBe('/media/5eed0000000000000000000000000001.jpg');
  });
});

describe('mediaUrl', () => {
  test('is the path of the image on the SITE_URL of the server', async () => {
    const { mediaUrl } = await loadMediaUrl('https://private-car-v1-dev.ao.t2g.io.vn');

    expect(mediaUrl(KEY)).toBe(
      'https://private-car-v1-dev.ao.t2g.io.vn/media/5eed0000000000000000000000000001.jpg',
    );
  });

  test('has one slash between the site URL and the path', async () => {
    const { mediaUrl } = await loadMediaUrl('http://localhost:3100/');

    expect(mediaUrl(KEY)).toBe('http://localhost:3100/media/5eed0000000000000000000000000001.jpg');
  });

  test('names neither the api nor a bucket', async () => {
    const { mediaUrl } = await loadMediaUrl();

    const url = mediaUrl(KEY);

    expect(url).not.toContain('api.example.test');
    expect(url).not.toMatch(/s3|amazonaws|\/api\//);
  });
});

describe('mediaKeyOf', () => {
  test('gives the key of a file name of 32 lowercase hex digits and .jpg', async () => {
    const { mediaKeyOf } = await loadMediaUrl();

    expect(mediaKeyOf('5eed0000000000000000000000000001.jpg')).toBe(KEY);
    expect(mediaKeyOf('0123456789abcdef0123456789abcdef.jpg')).toBe(
      '0123456789abcdef0123456789abcdef',
    );
  });

  test.each([
    ['an uppercase key', '5EED0000000000000000000000000001.jpg'],
    ['a key of 31 digits', '5eed000000000000000000000000001.jpg'],
    ['a key of 33 digits', '5eed00000000000000000000000000001.jpg'],
    ['a letter beyond f', '5eed000000000000000000000000000g.jpg'],
    ['an uppercase extension', '5eed0000000000000000000000000001.JPG'],
    ['another extension', '5eed0000000000000000000000000001.png'],
    ['no extension', '5eed0000000000000000000000000001'],
    ['a parent folder', '../x.jpg'],
    ['a parent folder before a valid name', '../5eed0000000000000000000000000001.jpg'],
    ['an encoded parent folder', '..%2F5eed0000000000000000000000000001.jpg'],
    ['a slash inside', '5eed000000000000/0000000000000001.jpg'],
    ['a query', '5eed0000000000000000000000000001.jpg?w=1'],
    ['a trailing new line', '5eed0000000000000000000000000001.jpg\n'],
    ['a leading space', ' 5eed0000000000000000000000000001.jpg'],
    ['an empty name', ''],
  ])('gives null for %s', async (_case, file) => {
    const { mediaKeyOf } = await loadMediaUrl();

    expect(mediaKeyOf(file)).toBeNull();
  });
});
