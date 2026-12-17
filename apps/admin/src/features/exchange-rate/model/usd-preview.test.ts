import { describe, expect, it } from 'vitest';

import { formatApproxUsd, PREVIEW_VND, usdFromVnd } from './usd-preview';

// The USD preview of the Exchange rate page (ADM-SET02.6): the same formula and the same example set as money.ts of the
// web (NFR22 of the SPEC of PCAR-52, AC24, AC25), so the owner sees the dollar price the web will show.

describe('usdFromVnd, the example set of NFR22', () => {
  it('AC24 gives 46 dollars for 1,200,000 VND at 26,000 VND per dollar', () => {
    expect(usdFromVnd(1_200_000, 26_000)).toBe(46);
  });

  it('AC24 rounds 50.5 dollars up to 51, for 1,313,000 VND', () => {
    expect(usdFromVnd(1_313_000, 26_000)).toBe(51);
  });

  it('rounds below half down, 1,312,999 VND giving 50', () => {
    expect(usdFromVnd(1_312_999, 26_000)).toBe(50);
  });

  it('AC25 gives no dollar price when there is no exchange rate', () => {
    expect(usdFromVnd(1_200_000, null)).toBeNull();
  });

  it('gives no dollar price when it rounds to 0, for a price very small next to the rate', () => {
    expect(usdFromVnd(1_000, 100_000)).toBeNull();
  });

  it('gives 1 dollar for a price of exactly half the rate', () => {
    expect(usdFromVnd(50_000, 100_000)).toBe(1);
  });

  it('gives no dollar price for a rate that is not above 0', () => {
    expect(usdFromVnd(1_200_000, 0)).toBeNull();
  });
});

describe('formatApproxUsd, ~$ and a whole number', () => {
  it.each(['vi', 'en'] as const)('AC24 writes ~$46 in %s', (locale) => {
    expect(formatApproxUsd(46, locale)).toBe('~$46');
  });

  it.each([
    ['en', '~$1,234'],
    ['vi', '~$1.234'],
  ] as const)('writes the digit groups of %s', (locale, expected) => {
    expect(formatApproxUsd(1234, locale)).toBe(expected);
  });
});

describe('the price of the preview', () => {
  it('is 1,200,000 VND, the 4-seat price of the example of AC24', () => {
    expect(PREVIEW_VND).toBe(1_200_000);
  });
});
