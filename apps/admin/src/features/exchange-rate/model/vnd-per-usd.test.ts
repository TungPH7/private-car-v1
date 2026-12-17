import { describe, expect, it } from 'vitest';

import { formatVndPerUsd, readVndPerUsd, VND_PER_USD } from './vnd-per-usd';

// The rule of the field of the Exchange rate page (ADM-SET02.5, AC45): empty is valid and means VND only on the web;
// anything else is a whole number from 10,000 to 100,000, typed with or without the digit groups of either language.

describe('readVndPerUsd', () => {
  it('AC45 reads an empty field as no exchange rate, which is valid', () => {
    expect(readVndPerUsd('')).toEqual({ status: 'empty' });
    expect(readVndPerUsd('   ')).toEqual({ status: 'empty' });
  });

  it.each([
    ['26000', 26_000],
    ['26.000', 26_000],
    ['26,000', 26_000],
    [' 26.000 ', 26_000],
    ['100.000', 100_000],
    ['10000', 10_000],
  ])('AC45 reads %j as %i', (text, value) => {
    expect(readVndPerUsd(text)).toEqual({ status: 'valid', value });
  });

  it.each(['9999', '9.999', '100001', '100.001', '0', '1.000.000'])(
    'AC45 refuses %j, out of 10,000 to 100,000',
    (text) => {
      expect(readVndPerUsd(text)).toEqual({ status: 'invalid' });
    },
  );

  it.each([
    '26000.5',
    '26.000,5',
    '26.5',
    '26,00',
    '26.0000',
    '2.6.000',
    '26.000,000',
    'abc',
    '-26000',
    '26 000',
    '+26000',
    '١٢٣٤٥',
  ])('AC45 refuses %j, which is not a whole number', (text) => {
    expect(readVndPerUsd(text)).toEqual({ status: 'invalid' });
  });

  it('takes the bounds of the api', () => {
    expect(VND_PER_USD).toEqual({ min: 10_000, max: 100_000 });
  });
});

describe('formatVndPerUsd', () => {
  it('writes 26.000 in Vietnamese', () => {
    expect(formatVndPerUsd(26_000, 'vi')).toBe('26.000');
  });

  it('writes 26,000 in English', () => {
    expect(formatVndPerUsd(26_000, 'en')).toBe('26,000');
  });
});
