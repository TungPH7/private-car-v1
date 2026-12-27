import { describe, expect, test } from 'vitest';

import { siteDefaults } from '~/config/site-defaults';

// The values the web shows before it has ever read the api (NFR6 of PCAR-8): the default theme, the default brand
// name, and no contact channel, so a page never links to a channel nobody configured (AC31).
describe('siteDefaults', () => {
  test('has the default theme, the default brand name, and no contact channel, message or detail', () => {
    expect(siteDefaults).toEqual({
      brandName: 'Lantern Drivers',
      holidayTheme: 'default',
      contactChannels: {},
      wechatQr: null,
      openingMessages: {},
      contactInfo: { address: null, mapEmbedUrl: null, replyHours: null, email: null },
    });
  });
});
