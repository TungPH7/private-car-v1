// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { DEVICES, isGoogleMaps, PAGES } from './smoothness.mjs';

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

describe('PAGES', () => {
  it('scrolls /en, /ja, and the route page (AC32 of PCAR-52) and the tour page (AC10 of PCAR-104) of the stub api, the Contact page (NFR2 of PCAR-152) and the page of the cars (AC19 of PCAR-154)', () => {
    expect(PAGES).toEqual([
      '/en',
      '/ja',
      '/en/routes/da-nang-airport-to-hoi-an',
      '/en/day-trips/hue-city-tour-3-sites',
      '/en/contact',
      '/en/cars',
    ]);
  });
});

describe('isGoogleMaps', () => {
  it('NFR2 is the map of the Contact page, which the run answers itself, and no page or file of the web', () => {
    expect(isGoogleMaps(new URL('https://www.google.com/maps/embed?pb=!1m14'))).toBe(true);
    expect(isGoogleMaps(new URL('https://maps.googleapis.com/maps/api/js'))).toBe(false);
    expect(isGoogleMaps(new URL('http://127.0.0.1:3000/en/contact'))).toBe(false);
  });
});
