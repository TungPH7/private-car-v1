import { describe, expect, test } from 'vitest';

import { buildContactLinks, telephoneOf } from '~/lib/site-settings/contact-links';

// The links of the contact channels (NFR11 of PCAR-8): each one follows the fixed pattern of its channel, a value of the
// wrong format drops the channel as if it were empty (AC31), and no URL ever comes whole from the configuration.

describe('buildContactLinks', () => {
  test('builds each channel from its fixed pattern', () => {
    const links = buildContactLinks({
      whatsapp: '15555550100',
      zalo: '15555550101',
      phone: '15555550102',
      messenger: 'lanterndrivers.test',
      kakaotalk: 'lanterndrivers.test',
      line: 'lanterndrivers.test',
    });

    expect(Object.fromEntries(links.map((link) => [link.channel, link.href]))).toEqual({
      whatsapp: 'https://wa.me/15555550100',
      zalo: 'https://zalo.me/15555550101',
      phone: 'tel:+15555550102',
      messenger: 'https://m.me/lanterndrivers.test',
      kakaotalk: 'https://pf.kakao.com/lanterndrivers.test',
      line: 'https://line.me/R/ti/p/@lanterndrivers.test',
    });
  });

  test('lists the channels in the order of the design: WhatsApp, KakaoTalk, LINE, Zalo, Messenger, Call', () => {
    const links = buildContactLinks({
      phone: '15555550102',
      line: 'ld',
      zalo: '15555550101',
      messenger: 'ld',
      whatsapp: '15555550100',
      kakaotalk: 'ld',
    });

    expect(links.map((link) => link.channel)).toEqual([
      'whatsapp',
      'kakaotalk',
      'line',
      'zalo',
      'messenger',
      'phone',
    ]);
  });

  test('leaves out a channel with no value', () => {
    const links = buildContactLinks({ whatsapp: '15555550100' });

    expect(links.map((link) => link.channel)).toEqual(['whatsapp']);
  });

  test('returns no link when no channel has a value', () => {
    expect(buildContactLinks({})).toEqual([]);
  });

  test.each([
    ['a number with a plus sign', { whatsapp: '+15555550100' }],
    ['a number starting with 0', { zalo: '0905555010' }],
    ['a number of 6 digits', { phone: '123456' }],
    ['a number of 16 digits', { phone: '1234567890123456' }],
    ['a number with spaces', { phone: '1 555 555 0102' }],
    ['a URL in place of a number', { whatsapp: 'https://evil.example/15555550100' }],
    ['an ID with a slash', { messenger: 'evil.example/phish' }],
    ['an ID with a colon', { line: 'javascript:alert(1)' }],
    ['an ID with a space', { kakaotalk: 'lantern drivers' }],
    ['an ID of 65 characters', { messenger: 'a'.repeat(65) }],
    ['an empty ID', { line: '' }],
  ])('drops a channel whose value is malformed: %s', (_case, channels) => {
    expect(buildContactLinks(channels)).toEqual([]);
  });

  test('keeps the other channels when one is malformed', () => {
    const links = buildContactLinks({ whatsapp: 'not-a-number', line: 'lanterndrivers.test' });

    expect(links).toEqual([
      { channel: 'line', href: 'https://line.me/R/ti/p/@lanterndrivers.test', external: true },
    ]);
  });

  test('marks the call link as not external, and the chat apps as external', () => {
    const links = buildContactLinks({ whatsapp: '15555550100', phone: '15555550102' });

    expect(links.map(({ channel, external }) => [channel, external])).toEqual([
      ['whatsapp', true],
      ['phone', false],
    ]);
  });
});

describe('telephoneOf', () => {
  test('gives the phone channel in E.164 form', () => {
    expect(telephoneOf({ phone: '15555550102' })).toBe('+15555550102');
  });

  test('gives nothing when the phone channel is empty or malformed', () => {
    expect(telephoneOf({})).toBeUndefined();
    expect(telephoneOf({ phone: '+1 555' })).toBeUndefined();
  });
});
