// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { driverPhotoOf, driverPhotoPath } from '~/lib/fleet/driver-photo-url';

// Epic PCAR-154. The path of the portrait of a driver on the host of the web, `/driver-photos/<key>-<size>.jpg` (API
// Contract "Ảnh chân dung" of the plan), and what a file name of that folder asks for.

const KEY = '5eed0000000000000000000000000001';

describe('driverPhotoPath', () => {
  test('is /driver-photos/<key>-<size>.jpg on the host of the web', () => {
    expect(driverPhotoPath(KEY, 'small')).toBe(`/driver-photos/${KEY}-small.jpg`);
    expect(driverPhotoPath(KEY, 'large')).toBe(`/driver-photos/${KEY}-large.jpg`);
  });
});

describe('driverPhotoOf', () => {
  test('gives the key and the size of a file name', () => {
    expect(driverPhotoOf(`${KEY}-small.jpg`)).toEqual({ key: KEY, size: 'small' });
    expect(driverPhotoOf(`${KEY}-large.jpg`)).toEqual({ key: KEY, size: 'large' });
  });

  test.each([
    ['no size', `${KEY}.jpg`],
    ['another size', `${KEY}-medium.jpg`],
    ['a size of an object', `${KEY}-toString.jpg`],
    ['an uppercase key', `${KEY.toUpperCase()}-small.jpg`],
    ['a key of 31 digits', `${KEY.slice(1)}-small.jpg`],
    ['a key of 33 digits', `0${KEY}-small.jpg`],
    ['an uppercase extension', `${KEY}-small.JPG`],
    ['another extension', `${KEY}-small.png`],
    ['a parent folder', `../${KEY}-small.jpg`],
    ['a query', `${KEY}-small.jpg?w=1`],
    ['a trailing new line', `${KEY}-small.jpg\n`],
    ['an empty name', ''],
  ])('gives null for %s', (_case, file) => {
    expect(driverPhotoOf(file)).toBeNull();
  });
});
