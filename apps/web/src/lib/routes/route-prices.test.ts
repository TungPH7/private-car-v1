import { describe, expect, it } from 'vitest';

import { lowestPrice, vehicleChoiceOf } from '~/lib/routes/route-prices';

// Epic PCAR-52, Story PCAR-66. The "from" price of a route page (USR-ROUT02.5, AC16): the lowest of the cars with a
// price; and which cars the summary sentence names (USR-ROUT02.8, "Câu trả lời đầu trang" of the SEO section).

describe('lowestPrice', () => {
  it('AC16 is the lowest price of the cars with a price', () => {
    expect(
      lowestPrice([
        { vehicleType: 'seat-4', vnd: 1_200_000 },
        { vehicleType: 'seat-7', vnd: 1_500_000 },
      ]),
    ).toEqual({ vehicleType: 'seat-4', vnd: 1_200_000 });
  });

  it('AC16 is the 7-seat price when it is the lower one', () => {
    expect(
      lowestPrice([
        { vehicleType: 'seat-4', vnd: 1_600_000 },
        { vehicleType: 'seat-7', vnd: 1_500_000 },
      ]),
    ).toEqual({ vehicleType: 'seat-7', vnd: 1_500_000 });
  });

  it('AC16 is the one price of a route with one car', () => {
    expect(lowestPrice([{ vehicleType: 'seat-7', vnd: 900_000 }])).toEqual({
      vehicleType: 'seat-7',
      vnd: 900_000,
    });
  });
});

describe('vehicleChoiceOf', () => {
  it('AC16 is "both" with a 4-seat and a 7-seat price', () => {
    expect(
      vehicleChoiceOf([
        { vehicleType: 'seat-4', vnd: 1_200_000 },
        { vehicleType: 'seat-7', vnd: 1_500_000 },
      ]),
    ).toBe('both');
  });

  it('AC16 is "four" with the 4-seat price only', () => {
    expect(vehicleChoiceOf([{ vehicleType: 'seat-4', vnd: 1_200_000 }])).toBe('four');
  });

  it('is "seven" with the 7-seat price only', () => {
    expect(vehicleChoiceOf([{ vehicleType: 'seat-7', vnd: 1_500_000 }])).toBe('seven');
  });
});
