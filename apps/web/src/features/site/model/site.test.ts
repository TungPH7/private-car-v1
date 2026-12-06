import { describe, expect, it } from 'vitest';

import {
  buildCopyrightNotice,
  findChatWithUsLink,
  splitWordmark,
} from '~/features/site/model/site';
import { buildContactLinks } from '~/lib/site-settings/contact-links';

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

describe('findChatWithUsLink', () => {
  it('AC4 gives the WhatsApp link, the main channel, for "Chat with us"', () => {
    const links = buildContactLinks({ zalo: '15555550101', whatsapp: '15555550100' });

    expect(findChatWithUsLink(links)).toEqual({
      channel: 'whatsapp',
      href: 'https://wa.me/15555550100',
      external: true,
    });
  });

  it('AC4 gives nothing when WhatsApp has no value, even when other channels have one', () => {
    const links = buildContactLinks({ zalo: '15555550101', phone: '15555550102' });

    expect(findChatWithUsLink(links)).toBeUndefined();
  });
});
