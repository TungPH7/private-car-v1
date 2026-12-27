import { describe, expect, it } from 'vitest';

import { buildCopyrightNotice, splitWordmark } from '~/features/site/model/site';

describe('buildCopyrightNotice', () => {
  it('writes the sign, the year, then the brand name of the configuration (USR-HOME01.19)', () => {
    expect(buildCopyrightNotice('Lantern Drivers', 2027)).toBe('© 2027 Lantern Drivers');
  });
});

describe('splitWordmark', () => {
  it('puts the last word of the brand name apart, for its accent colour', () => {
    expect(splitWordmark('Lantern Drivers')).toEqual({ lead: 'Lantern ', accent: 'Drivers' });
  });

  it('keeps every word before the last one in the lead', () => {
    expect(splitWordmark('Hoi An Private Cars')).toEqual({
      lead: 'Hoi An Private ',
      accent: 'Cars',
    });
  });

  it('gives a brand name of one word the accent only', () => {
    expect(splitWordmark('Lantern')).toEqual({ lead: '', accent: 'Lantern' });
  });

  it('ignores the spaces around the brand name and between its words', () => {
    expect(splitWordmark('  Lantern   Drivers ')).toEqual({ lead: 'Lantern ', accent: 'Drivers' });
  });
});
