import { describe, expect, test } from 'vitest';

import { locales } from '~/config/i18n';
import {
  buildContactLinks,
  channelOrderOf,
  chatAppNames,
  contactPageChannelOrder,
  telephoneOf,
  validChannelsOf,
  validChannelValue,
} from '~/lib/site-settings/contact-links';
import { contactChannels } from '~/lib/site-settings/site-settings-schema';
import { contactExamples } from '~/testing/contact-examples';

// The links of the contact channels (NFR11 of PCAR-8, NFR9 of PCAR-152): each one follows the fixed pattern of its
// channel, a value of the wrong format drops the channel as if it were empty (AC31 of PCAR-8), and no URL ever comes
// whole from the configuration. The patterns are the examples that the three apps share.

const ALL_CHANNELS = {
  whatsapp: '15555550100',
  zalo: '15555550101',
  phone: '15555550102',
  messenger: 'lanterndrivers.test',
  kakaotalk: 'lanterndrivers.test',
  line: 'lanterndrivers.test',
  wechat: 'lanterndrivers.test',
};

const channelsOf = (links: { channel: string }[]) => links.map((link) => link.channel);

describe('buildContactLinks', () => {
  test.each(contactExamples.links)(
    'AC14 builds the link of the shared examples: $name',
    ({ channel, value, message, href, desktopHref }) => {
      expect(buildContactLinks({ [channel]: value }, { message })).toEqual([
        {
          channel,
          href,
          external: channel !== 'phone',
          ...(desktopHref === undefined ? {} : { desktopHref }),
        },
      ]);
    },
  );

  test('AC4 links WeChat to the Contact page of the web, with no message, in the same tab', () => {
    expect(buildContactLinks({ wechat: 'lanterndrivers.test' }, { message: 'Hello' })).toEqual([
      { channel: 'wechat', href: '/contact', external: false },
    ]);
  });

  test('AC4 lists the channels in the order of the footer: WhatsApp, KakaoTalk, LINE, WeChat, Zalo, Messenger, Call', () => {
    expect(channelsOf(buildContactLinks(ALL_CHANNELS))).toEqual([
      'whatsapp',
      'kakaotalk',
      'line',
      'wechat',
      'zalo',
      'messenger',
      'phone',
    ]);
  });

  test('AC10 lists the channels in the order of the Contact page', () => {
    expect(channelsOf(buildContactLinks(ALL_CHANNELS, { order: contactPageChannelOrder }))).toEqual(
      ['whatsapp', 'zalo', 'messenger', 'kakaotalk', 'line', 'phone', 'wechat'],
    );
  });

  test.each([
    ['en', ['whatsapp', 'messenger', 'kakaotalk', 'line', 'wechat', 'zalo', 'phone']],
    ['fr', ['whatsapp', 'messenger', 'kakaotalk', 'line', 'wechat', 'zalo', 'phone']],
    ['vi', ['zalo', 'messenger', 'whatsapp', 'kakaotalk', 'line', 'wechat', 'phone']],
    ['ko', ['kakaotalk', 'whatsapp', 'line', 'messenger', 'wechat', 'zalo', 'phone']],
    ['ja', ['line', 'whatsapp', 'messenger', 'kakaotalk', 'wechat', 'zalo', 'phone']],
    ['zh', ['wechat', 'whatsapp', 'line', 'messenger', 'kakaotalk', 'zalo', 'phone']],
  ] as const)('AC16 lists the channels in the order of the language: %s', (locale, order) => {
    expect(channelsOf(buildContactLinks(ALL_CHANNELS, { order: channelOrderOf(locale) }))).toEqual(
      order,
    );
  });

  test('every order holds every channel once', () => {
    const every = [...contactChannels].sort();
    for (const order of [contactPageChannelOrder, ...locales.map(channelOrderOf)]) {
      expect([...order].sort()).toEqual(every);
    }
  });

  test('leaves out a channel with no value, and returns no link when none has one', () => {
    expect(channelsOf(buildContactLinks({ whatsapp: '15555550100' }))).toEqual(['whatsapp']);
    expect(buildContactLinks({})).toEqual([]);
  });

  test.each(contactExamples.channelValues)(
    'drops a channel whose value is malformed, and keeps a well-formed one: $channel $value',
    ({ channel, value, accepted }) => {
      expect(channelsOf(buildContactLinks({ [channel]: value }))).toEqual(
        accepted ? [channel] : [],
      );
    },
  );

  test('keeps the other channels when one is malformed', () => {
    expect(
      channelsOf(buildContactLinks({ whatsapp: 'not-a-number', line: 'lanterndrivers.test' })),
    ).toEqual(['line']);
  });
});

describe('chatAppNames', () => {
  test('has the proper name of WeChat', () => {
    expect(chatAppNames.wechat).toBe('WeChat');
  });
});

describe('validChannelValue', () => {
  test('gives a well-formed value, and nothing for a malformed or a missing one', () => {
    expect(validChannelValue({ wechat: 'lanterndrivers.test' }, 'wechat')).toBe(
      'lanterndrivers.test',
    );
    expect(validChannelValue({ wechat: 'lantern drivers' }, 'wechat')).toBeUndefined();
    expect(validChannelValue({}, 'wechat')).toBeUndefined();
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

describe('validChannelsOf', () => {
  test('AC31 keeps the well-formed values only, so no other value reaches the browser', () => {
    expect(
      validChannelsOf({
        whatsapp: '15555550100',
        line: 'https://evil.example/phish',
        zalo: '',
        phone: undefined,
      }),
    ).toEqual({ whatsapp: '15555550100' });
  });

  test('AC12 is empty with no channel, and then the page has no button to write with', () => {
    expect(validChannelsOf({})).toEqual({});
  });
});
