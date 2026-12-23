import { describe, expect, it } from 'vitest';

import { tourNameOf } from './tour-name';

const NO_NAMES = { en: null, vi: null, ko: null, zh: null, ja: null, fr: null };

// ADM-TRIP01.8: a draft may have no name in the language of the admin yet.
describe('tourNameOf', () => {
  it('takes the name in the language of the admin', () => {
    const names = { ...NO_NAMES, en: 'Hue City Tour', vi: 'Huế City Tour' };

    expect(tourNameOf(names, 'vi')).toEqual({ text: 'Huế City Tour', language: 'vi' });
  });

  it('takes the English name when the language of the admin has none', () => {
    const names = { ...NO_NAMES, en: 'Hue City Tour', ko: '후에 시티투어' };

    expect(tourNameOf(names, 'vi')).toEqual({ text: 'Hue City Tour', language: 'en' });
  });

  it('takes the first language that has a name when English has none either', () => {
    const names = { ...NO_NAMES, fr: 'Visite de Hué', ko: '후에 시티투어' };

    expect(tourNameOf(names, 'vi')).toEqual({ text: '후에 시티투어', language: 'ko' });
  });

  it('gives nothing when no language has a name', () => {
    expect(tourNameOf(NO_NAMES, 'vi')).toBeNull();
    expect(tourNameOf({ ...NO_NAMES, en: ' ' }, 'vi')).toBeNull();
  });
});
