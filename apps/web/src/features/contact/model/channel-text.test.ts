import { describe, expect, it } from 'vitest';

import { channelText } from '~/features/contact/model/channel-text';

// What each card of the Contact page shows under the name of its app (AC10, USR-INFO02.4 of PCAR-152).

describe('channelText', () => {
  it.each([
    ['whatsapp', '84000000001', '+84 000 000 001'],
    ['zalo', '84000000001', '+84 000 000 001'],
    ['phone', '15555550102', '+15555550102'],
    ['phone', '842345678', '+842345678'],
    ['messenger', 'lanterndrivers.test', 'm.me/lanterndrivers.test'],
    ['line', 'lanterndrivers.test', '@lanterndrivers.test'],
    ['kakaotalk', 'lanterndrivers.test', 'lanterndrivers.test'],
    ['wechat', 'lanterndrivers.test', 'lanterndrivers.test'],
  ] as const)('AC10 writes the value of %s: %s', (channel, value, expected) => {
    expect(channelText(channel, value)).toBe(expected);
  });
});
