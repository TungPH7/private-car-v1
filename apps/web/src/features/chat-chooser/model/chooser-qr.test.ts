import { describe, expect, it, vi } from 'vitest';

import { chooserQrOf } from '~/features/chat-chooser/model/chooser-qr';

// The QR code of WeChat in the app chooser (AC15, AC24 of PCAR-152): whole, and sharp enough to scan.
vi.mock('~/config/env/server', () => ({ env: {} }));

const KEY = 'a'.repeat(32);

describe('chooserQrOf', () => {
  it('AC24 has the code at 140px wide in its own shape, and at twice that for a sharp screen', () => {
    const qr = chooserQrOf({ key: KEY, width: 828, height: 1124 });

    expect(qr).toMatchObject({ width: 140, height: 190 });
    const media = encodeURIComponent(`/media/${KEY}.jpg`);
    expect(qr?.src).toContain(`/_next/image?url=${media}&w=`);
    expect(qr?.srcSet).toMatch(/ 1x, .+ 2x$/);
  });

  it('is nothing without a code', () => {
    expect(chooserQrOf(null)).toBeNull();
  });
});
