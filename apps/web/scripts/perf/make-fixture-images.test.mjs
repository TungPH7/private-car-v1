// @vitest-environment node
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  DRIVER_LARGE,
  DRIVER_SMALL,
  FIXTURE_HEIGHT,
  FIXTURE_IMAGES,
  FIXTURE_WIDTH,
  fixturePath,
  seededRandom,
} from './make-fixture-images.mjs';

/** The width and height of the first frame (SOF0–SOF2) of a JPEG, read from its markers. */
function jpegSize(bytes) {
  let offset = 2;
  while (offset < bytes.length) {
    const marker = bytes[offset + 1];
    const length = bytes.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc2) {
      return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  throw new Error('No SOF marker');
}

describe('seededRandom', () => {
  it('gives the same numbers for the same seed, so the images can be drawn again', () => {
    const first = seededRandom(42);
    const second = seededRandom(42);

    expect(Array.from({ length: 5 }, first)).toEqual(Array.from({ length: 5 }, second));
  });

  it('gives other numbers for another seed, each in [0, 1)', () => {
    const numbers = Array.from({ length: 1000 }, seededRandom(7));

    expect(numbers).not.toEqual(Array.from({ length: 1000 }, seededRandom(8)));
    expect(numbers.every((value) => value >= 0 && value < 1)).toBe(true);
  });
});

/** The images as heavy as a camera photo: all but the two sizes of the photo of a driver. */
const PHOTOS = FIXTURE_IMAGES.filter((image) => !image.name.startsWith('driver-'));

describe('the fixture images (NFR8)', () => {
  it('has the covers of the measured route and tour, the images of two stops and of the two cars, and the photo of a driver in two sizes, each with a seed of its own', () => {
    expect(FIXTURE_IMAGES.map((image) => image.name)).toEqual([
      'route-cover',
      'stop-marble-mountains',
      'stop-my-khe-beach',
      'tour-cover',
      'car-seat-4',
      'car-seat-7',
      'driver-large',
      'driver-small',
    ]);
    expect(new Set(FIXTURE_IMAGES.map((image) => image.seed)).size).toBe(FIXTURE_IMAGES.length);
  });

  it.each(PHOTOS)('keeps $name as a JPEG of 2048 × 1365', ({ name }) => {
    const bytes = readFileSync(fixturePath(name));

    expect([...bytes.subarray(0, 2)]).toEqual([0xff, 0xd8]);
    expect(jpegSize(bytes)).toEqual({ width: FIXTURE_WIDTH, height: FIXTURE_HEIGHT });
  });

  it.each(PHOTOS)(
    'gives $name the detail of a photo, not a flat gradient: hundreds of KB',
    ({ name }) => {
      expect(readFileSync(fixturePath(name)).length).toBeGreaterThan(250_000);
    },
  );

  it.each([
    { name: 'driver-large', size: DRIVER_LARGE, minBytes: 80_000, maxBytes: 120_000 },
    { name: 'driver-small', size: DRIVER_SMALL, minBytes: 8_000, maxBytes: 15_000 },
  ])(
    'keeps $name in the size of the api, near the most NFR3 of PCAR-154 lets it weigh',
    ({ name, size, minBytes, maxBytes }) => {
      const bytes = readFileSync(fixturePath(name));

      expect(jpegSize(bytes)).toEqual(size);
      expect(bytes.length).toBeGreaterThan(minBytes);
      expect(bytes.length).toBeLessThanOrEqual(maxBytes);
    },
  );
});
