import { describe, expect, it } from 'vitest';

import { googleMapsUrlOf } from '~/features/contact/model/google-maps';

describe('googleMapsUrlOf', () => {
  it('AC11 searches the address of the admin, whatever signs it has', () => {
    const address = 'Số 1 & 2 Đường Thử, Huế #3?';
    const url = new URL(googleMapsUrlOf(address));

    expect(`${url.origin}${url.pathname}`).toBe('https://www.google.com/maps/search/');
    expect([...url.searchParams]).toEqual([
      ['api', '1'],
      ['query', address],
    ]);
    expect(url.hash).toBe('');
  });
});
