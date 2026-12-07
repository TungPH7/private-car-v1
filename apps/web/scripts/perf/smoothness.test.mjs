// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { DEVICES } from './smoothness.mjs';

describe('DEVICES', () => {
  it('AC40 keeps the mobile profile: 390 x 844 at DPR 3, CPU 4 times slower, the 4G of DevTools', () => {
    expect(DEVICES.mobile.context).toEqual({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    });
    expect(DEVICES.mobile.cpuThrottlingRate).toBe(4);
    expect(DEVICES.mobile.network).toEqual({
      latency: 165,
      downloadThroughput: (9000 * 0.9 * 1000) / 8,
      uploadThroughput: (1500 * 0.9 * 1000) / 8,
    });
  });

  it('AC40 scrolls the mobile profile with the mouse wheel gesture, which scrolls on Windows and Linux alike', () => {
    expect(DEVICES.mobile.gestureSourceType).toBe('mouse');
  });

  it('AC40 scrolls the desktop profile with the mouse wheel gesture', () => {
    expect(DEVICES.desktop.gestureSourceType).toBe('mouse');
  });
});
