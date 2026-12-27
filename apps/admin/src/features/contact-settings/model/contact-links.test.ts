import { describe, expect, it } from 'vitest';

import { contactExamples } from '@/testing/contact-examples';

import { isChannelValue, tryLinkOf } from './contact-links';

// The link of "Thử mở" (ADM-SET03.2, AC22 of PCAR-152): the one the web opens for the value typed, on this device. The
// examples are the contract the three apps share.

const COMPUTER = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0 };
const PHONE = {
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
  maxTouchPoints: 5,
};
const IPAD = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 };
const MAC = { ...IPAD, maxTouchPoints: 0 };

describe('tryLinkOf', () => {
  it.each(contactExamples.links)(
    'AC22 opens the link of the web on a phone: $name',
    ({ channel, value, message = '', href }) => {
      expect(tryLinkOf(channel, value, message, PHONE)).toBe(href);
    },
  );

  it.each(contactExamples.links)(
    'AC22 opens the link of the web on a computer: $name',
    ({ channel, value, message = '', href, desktopHref }) => {
      expect(tryLinkOf(channel, value, message, COMPUTER)).toBe(desktopHref ?? href);
    },
  );

  it('AC22 tells an iPad, which says it is a Mac, from a Mac', () => {
    expect(tryLinkOf('line', 'lanterndrivers.test', 'Hello', IPAD)).toContain('/oaMessage/');
    expect(tryLinkOf('line', 'lanterndrivers.test', 'Hello', MAC)).toContain('/ti/p/');
  });

  it('AC22 has no link for WeChat, whose app opens no chat from one', () => {
    expect(tryLinkOf('wechat', 'lanterndrivers.test', 'Hello', COMPUTER)).toBeNull();
  });

  it('AC22 leaves out the spaces around a value and a message, as the save does', () => {
    expect(tryLinkOf('whatsapp', ' 15555550100 ', ' Hello ', COMPUTER)).toBe(
      'https://wa.me/15555550100?text=Hello',
    );
    expect(tryLinkOf('whatsapp', '15555550100', '  ', COMPUTER)).toBe('https://wa.me/15555550100');
  });

  it.each(contactExamples.channelValues.filter(({ accepted }) => !accepted))(
    'AC22 has no link for a wrong value: $channel "$value"',
    ({ channel, value }) => {
      expect(tryLinkOf(channel, value, 'Hello', COMPUTER)).toBeNull();
    },
  );
});

describe('isChannelValue', () => {
  it.each(contactExamples.channelValues)(
    'AC23 agrees with the web and the api: $channel "$value" is accepted: $accepted',
    ({ channel, value, accepted }) => {
      expect(isChannelValue(channel, value)).toBe(accepted);
    },
  );
});
