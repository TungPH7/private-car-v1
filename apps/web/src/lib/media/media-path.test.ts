import { describe, expect, test } from 'vitest';

import { mediaPath } from '~/lib/media/media-path';

// Epic PCAR-52: the one fixed path of an image on the host of the web (NFR5, NFR14).

describe('mediaPath', () => {
  test('is /media/<key>.jpg on the host of the web', () => {
    expect(mediaPath('5eed0000000000000000000000000001')).toBe(
      '/media/5eed0000000000000000000000000001.jpg',
    );
  });
});
