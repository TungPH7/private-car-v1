import { describe, expect, it } from 'vitest';

import { whatsAppMessageUrl } from '~/lib/chat/message-link';

describe('whatsAppMessageUrl', () => {
  const HREF = 'https://wa.me/15555550100';

  it('puts the message, encoded, in the text parameter of the link of the configuration', () => {
    const message = 'Xin chào Lantern Drivers, tôi muốn đặt xe riêng:\n• Từ: Huế';
    const url = new URL(whatsAppMessageUrl(HREF, message));

    expect(`${url.origin}${url.pathname}`).toBe(HREF);
    expect([...url.searchParams.keys()]).toEqual(['text']);
    expect(url.searchParams.get('text')).toBe(message);
  });

  it('keeps what the guest typed inside the text parameter, whatever it holds', () => {
    const url = whatsAppMessageUrl(HREF, 'a&phone=1#x?y=2 /%');

    expect(url).toBe(`${HREF}?text=a%26phone%3D1%23x%3Fy%3D2%20%2F%25`);
    expect(new URL(url).searchParams.get('text')).toBe('a&phone=1#x?y=2 /%');
  });
});
