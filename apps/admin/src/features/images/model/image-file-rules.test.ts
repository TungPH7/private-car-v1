import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api/api-error';

import {
  ACCEPTED_IMAGE_TYPES,
  checkImageFile,
  IMAGE_ERROR,
  imageErrorOf,
  MAX_IMAGE_BYTES,
} from './image-file-rules';

// What the image field accepts before it sends a file, and what it says of a refused upload (AC41; NFR13 and the API
// Contract "Ảnh" of docs/specs/PCAR-52/plan.md).

function fileOf(type: string, bytes = 4, name = 'photo') {
  const file = new File([new Uint8Array(4)], name, { type });
  // A real 10 MB file is slow to make; the size is all the check reads.
  Object.defineProperty(file, 'size', { value: bytes });
  return file;
}

function httpError(status: number, code?: string) {
  return new ApiError({ kind: 'http', status, code, message: 'refused' });
}

describe('checkImageFile', () => {
  it('accepts a JPEG and a PNG', () => {
    expect(checkImageFile(fileOf('image/jpeg'))).toBeNull();
    expect(checkImageFile(fileOf('image/png'))).toBeNull();
  });

  it.each(['image/webp', 'image/gif', 'image/svg+xml', 'image/heic', 'application/pdf', ''])(
    'refuses a file of type "%s" with the words of IMAGE_TYPE_UNSUPPORTED',
    (type) => {
      expect(checkImageFile(fileOf(type))).toBe(IMAGE_ERROR.typeUnsupported);
    },
  );

  it('accepts exactly 10 MB, and refuses one byte more', () => {
    expect(checkImageFile(fileOf('image/jpeg', MAX_IMAGE_BYTES))).toBeNull();
    expect(checkImageFile(fileOf('image/jpeg', MAX_IMAGE_BYTES + 1))).toBe(IMAGE_ERROR.tooLarge);
  });

  it('counts 10 MB as the api does, 10 × 2^20 bytes', () => {
    expect(MAX_IMAGE_BYTES).toBe(10_485_760);
  });

  it('says the type first when a file is both of a wrong type and too large', () => {
    expect(checkImageFile(fileOf('image/webp', MAX_IMAGE_BYTES + 1))).toBe(
      IMAGE_ERROR.typeUnsupported,
    );
  });

  it('lists the types of the file picker', () => {
    expect(ACCEPTED_IMAGE_TYPES).toBe('image/jpeg,image/png');
  });
});

describe('imageErrorOf', () => {
  it.each([
    ['IMAGE_TYPE_UNSUPPORTED', IMAGE_ERROR.typeUnsupported],
    ['IMAGE_DIMENSIONS_TOO_LARGE', IMAGE_ERROR.dimensionsTooLarge],
    ['IMAGE_UNREADABLE', IMAGE_ERROR.unreadable],
  ] as const)('reads a 400 %s', (code, error) => {
    expect(imageErrorOf(httpError(400, code))).toBe(error);
  });

  it('reads a 413, of the api or of Caddy with no code, as a file above 10 MB', () => {
    expect(imageErrorOf(httpError(413, 'IMAGE_TOO_LARGE'))).toBe(IMAGE_ERROR.tooLarge);
    expect(imageErrorOf(httpError(413))).toBe(IMAGE_ERROR.tooLarge);
  });

  it('reads a 403 as an account that may not upload', () => {
    expect(imageErrorOf(httpError(403))).toBe(IMAGE_ERROR.forbidden);
  });

  it('reads a 503 as a storage that cannot take the image now', () => {
    expect(imageErrorOf(httpError(503, 'IMAGE_STORAGE_UNAVAILABLE'))).toBe(IMAGE_ERROR.unavailable);
  });

  it.each([
    ['a 400 of another code', httpError(400, 'VALIDATION_FAILED')],
    ['a 500', httpError(500)],
    ['no answer', new ApiError({ kind: 'network', message: 'offline' })],
    ['a timeout', new ApiError({ kind: 'timeout', message: 'slow' })],
    ['an answer that is not the contract', new ApiError({ kind: 'validation', message: 'bad' })],
    ['anything else', new Error('boom')],
  ])('reads %s as a failed upload', (_, error) => {
    expect(imageErrorOf(error)).toBe(IMAGE_ERROR.failed);
  });

  it('says nothing of an upload it stopped itself', () => {
    expect(imageErrorOf(new ApiError({ kind: 'canceled', message: 'stopped' }))).toBeNull();
  });
});
