// @vitest-environment node
import { createFormatter } from 'next-intl';
import { describe, expect, test } from 'vitest';

import { type Locale, locales } from '~/config/i18n';
import {
  formatApproxUsd,
  formatDistance,
  formatDuration,
  formatHoursAndMinutes,
  formatPrice,
  formatUsdPerKm,
  formatVnd,
  usdFromVnd,
  vndParts,
} from '~/lib/routes/money';

// Prices and durations of the routes (NFR22 of the SPEC of PCAR-52, AC24, AC25): USD is VND divided by the exchange
// rate, rounded half up in integers, and shows as `~$` and a whole number in the digit groups of the language; VND
// shows as the number of the language and "VND" (Epic PCAR-140); a duration shows in hours and minutes of the
// language. The formatter is the one of next-intl, as the pages get it from `getFormatter()`.

const formatterOf = (locale: Locale) => createFormatter({ locale });

// Narrow no-break space, the digit group separator of French in CLDR.
const NNBSP = '\u202f';

// No-break space, between the number and "VND".
const NBSP = '\u00a0';

describe('usdFromVnd, the example set of NFR22', () => {
  test('AC24 gives 46 dollars for 1,200,000 VND at 26,000 VND per dollar', () => {
    expect(usdFromVnd(1_200_000, 26_000)).toBe(46);
  });

  test('AC24 rounds 50.5 dollars up to 51, for 1,313,000 VND', () => {
    expect(usdFromVnd(1_313_000, 26_000)).toBe(51);
  });

  test('rounds below half down, 1,312,999 VND giving 50', () => {
    expect(usdFromVnd(1_312_999, 26_000)).toBe(50);
  });

  test('AC25 gives no dollar price when there is no exchange rate', () => {
    expect(usdFromVnd(1_200_000, null)).toBeNull();
  });

  test('gives no dollar price when it rounds to 0, for a price very small next to the rate', () => {
    expect(usdFromVnd(1_000, 100_000)).toBeNull();
  });

  test('gives 1 dollar for a price of exactly half the rate', () => {
    expect(usdFromVnd(50_000, 100_000)).toBe(1);
  });

  test('gives no dollar price for a rate that is not above 0', () => {
    expect(usdFromVnd(1_200_000, 0)).toBeNull();
  });
});

// Epic PCAR-140 (PCAR-144), AC1 and NFR9: the number as each language writes it, a no-break space, then "VND".
const AMOUNTS = [
  ['en', '1,300,000', '12,500,000'],
  ['vi', '1.300.000', '12.500.000'],
  ['ko', '1,300,000', '12,500,000'],
  ['zh', '1,300,000', '12,500,000'],
  ['ja', '1,300,000', '12,500,000'],
  ['fr', `1${NNBSP}300${NNBSP}000`, `12${NNBSP}500${NNBSP}000`],
] as const satisfies readonly (readonly [Locale, string, string])[];

describe('vndParts, the number of the language and the unit apart', () => {
  test.each(AMOUNTS)('AC1 gives the number of /%s and "VND"', (locale, seven, eight) => {
    const format = formatterOf(locale);

    expect(vndParts(format, 1_300_000)).toEqual({ amount: seven, unit: 'VND' });
    expect(vndParts(format, 12_500_000)).toEqual({ amount: eight, unit: 'VND' });
  });

  test('covers every language of the web', () => {
    expect(new Set(AMOUNTS.map(([locale]) => locale))).toEqual(new Set(locales));
  });
});

describe('formatVnd, a price on one line', () => {
  test.each(AMOUNTS)(
    'AC1 writes the number of /%s, a no-break space and "VND"',
    (locale, seven, eight) => {
      const format = formatterOf(locale);

      expect(formatVnd(format, 1_300_000)).toBe(`${seven}${NBSP}VND`);
      expect(formatVnd(format, 12_500_000)).toBe(`${eight}${NBSP}VND`);
    },
  );
});

describe('formatApproxUsd, ~$ and a whole number', () => {
  test.each(locales)('AC24 writes ~$46 on /%s', (locale) => {
    expect(formatApproxUsd(formatterOf(locale), 46)).toBe('~$46');
  });

  test.each([
    ['en', '~$1,234'],
    ['vi', '~$1.234'],
    ['ko', '~$1,234'],
    ['zh', '~$1,234'],
    ['ja', '~$1,234'],
    ['fr', `~$1${NNBSP}234`],
  ] as const)('writes the digit groups of /%s', (locale, expected) => {
    expect(formatApproxUsd(formatterOf(locale), 1234)).toBe(expected);
  });
});

describe('formatPrice', () => {
  test.each(AMOUNTS)(
    'AC1 on /%s gives the VND price, and the USD price only with an exchange rate',
    (locale, amount) => {
      const format = formatterOf(locale);
      const vnd = `${amount}${NBSP}VND`;

      expect(formatPrice(format, 1_300_000, 26_000)).toEqual({ vnd, usd: '~$50' });
      expect(formatPrice(format, 1_300_000, null)).toEqual({ vnd, usd: null });
    },
  );

  test('AC24 gives the VND price and ~$46 at 26,000 VND per dollar on /en', () => {
    expect(formatPrice(formatterOf('en'), 1_200_000, 26_000)).toEqual({
      vnd: `1,200,000${NBSP}VND`,
      usd: '~$46',
    });
  });

  test('AC24 gives ~$51 for 1,313,000 VND on /vi', () => {
    expect(formatPrice(formatterOf('vi'), 1_313_000, 26_000)).toEqual({
      vnd: `1.313.000${NBSP}VND`,
      usd: '~$51',
    });
  });

  test('AC25 gives only the VND price when there is no exchange rate', () => {
    expect(formatPrice(formatterOf('en'), 1_200_000, null)).toEqual({
      vnd: `1,200,000${NBSP}VND`,
      usd: null,
    });
  });

  test('gives only the VND price when the dollar price rounds to 0', () => {
    expect(formatPrice(formatterOf('en'), 1_000, 100_000)).toEqual({
      vnd: `1,000${NBSP}VND`,
      usd: null,
    });
  });
});

describe('formatDuration, hours and minutes of the language', () => {
  test.each([
    ['vi', 180, '≈ 3 giờ'],
    ['vi', 150, '≈ 2 giờ 30 phút'],
    ['en', 180, '≈ 3 hours'],
    ['en', 150, '≈ 2 hours 30 minutes'],
    ['en', 60, '≈ 1 hour'],
    ['en', 61, '≈ 1 hour 1 minute'],
    ['en', 45, '≈ 45 minutes'],
    ['ko', 150, '≈ 2시간 30분'],
    ['zh', 150, '≈ 2小时30分钟'],
    ['fr', 150, '≈ 2 heures 30 minutes'],
    ['fr', 60, '≈ 1 heure'],
  ] as const)('writes %s %i minutes as %s', (locale, minutes, expected) => {
    // CLDR puts a no-break space between some numbers and their unit, as in French, and changes which ones between
    // versions of ICU: the test reads it as a space.
    const text = formatDuration(formatterOf(locale), minutes).replace(/[\u00a0\u202f]/g, ' ');

    expect(text).toBe(expected);
  });

  test('writes the hours and the minutes of Japanese', () => {
    const text = formatDuration(formatterOf('ja'), 150);

    expect(text).toMatch(/^≈ 2\s?時間\s?30\s?分$/);
  });

  test('writes the longest duration of the api, 2,880 minutes, as 48 hours', () => {
    expect(formatDuration(formatterOf('en'), 2880)).toBe('≈ 48 hours');
  });
});

// The card of a day trip (Epic PCAR-104, USR-TRIP01.9) puts the `≈` in its message, "From {city} · ≈ {duration}", as
// the SEO section of the SPEC writes it: the duration alone, with no prefix.
describe('formatHoursAndMinutes, a duration of the language with no prefix', () => {
  test.each([
    ['vi', 480, '8 giờ'],
    ['en', 480, '8 hours'],
    ['vi', 150, '2 giờ 30 phút'],
    ['en', 45, '45 minutes'],
  ] as const)('writes %s %i minutes as %s', (locale, minutes, expected) => {
    const text = formatHoursAndMinutes(formatterOf(locale), minutes).replace(
      /[\u00a0\u202f]/g,
      ' ',
    );

    expect(text).toBe(expected);
  });

  test('is formatDuration with no "≈ " in front', () => {
    expect(formatDuration(formatterOf('fr'), 150)).toBe(
      `≈ ${formatHoursAndMinutes(formatterOf('fr'), 150)}`,
    );
  });
});

// The price of an extra kilometre of the hourly car hire (Epic PCAR-104, NFR18, USR-TRIP03.11): to the cent under 10
// dollars, as a whole dollar would make 8,000 VND "~$0". The same example set as the SPEC.
describe('formatUsdPerKm, the example set of NFR18', () => {
  test.each([
    [8_000, '0.31'],
    [10_000, '0.38'],
    [259_000, '9.96'],
    [260_000, '10'],
  ])('AC11 writes %i VND at 26,000 VND per dollar as %s on /en', (vnd, expected) => {
    expect(formatUsdPerKm(formatterOf('en'), vnd, 26_000)).toBe(expected);
  });

  test.each([
    ['en', '0.31'],
    ['vi', '0,31'],
    ['ko', '0.31'],
    ['zh', '0.31'],
    ['ja', '0.31'],
    ['fr', '0,31'],
  ] as const)('AC11 writes the decimals of /%s', (locale, expected) => {
    expect(formatUsdPerKm(formatterOf(locale), 8_000, 26_000)).toBe(expected);
  });

  test('always has two decimals under 10 dollars', () => {
    expect(formatUsdPerKm(formatterOf('en'), 13_000, 26_000)).toBe('0.50');
  });

  test('rounds half a cent up', () => {
    // 1.25 cents, then 1.5 cents.
    expect(formatUsdPerKm(formatterOf('en'), 1_250, 100_000)).toBe('0.01');
    expect(formatUsdPerKm(formatterOf('en'), 1_500, 100_000)).toBe('0.02');
  });

  test('is exact for the highest price of the api, past 32 bits', () => {
    expect(formatUsdPerKm(formatterOf('en'), 100_000_000, 26_000)).toBe('3,846');
  });

  test('gives nothing when it rounds to 0 cents', () => {
    expect(formatUsdPerKm(formatterOf('en'), 1_000, 1_000_000)).toBeNull();
  });

  test('gives nothing with no exchange rate, or one that is not above 0', () => {
    expect(formatUsdPerKm(formatterOf('en'), 8_000, null)).toBeNull();
    expect(formatUsdPerKm(formatterOf('en'), 8_000, 0)).toBeNull();
  });
});

describe('formatDistance, kilometres of the language', () => {
  test.each([
    ['en', 120, '120 km'],
    ['vi', 1250, '1.250 km'],
    ['en', 1250, '1,250 km'],
  ] as const)('writes %s %i km as %s', (locale, km, expected) => {
    const text = formatDistance(formatterOf(locale), km).replace(/[\u00a0\u202f]/g, ' ');

    expect(text).toBe(expected);
  });
});
