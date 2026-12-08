import { describe, expect, it } from 'vitest';

import tokensCss from '@/styles/tokens.css?raw';

import {
  DEFAULT_HOLIDAY_THEME,
  HOLIDAY_THEME,
  HOLIDAY_THEME_CODES,
  isHolidayThemeCode,
  toHolidayThemeCode,
} from './holiday-themes';

describe('the holiday themes the admin knows', () => {
  it('are Default and Christmas, Default first', () => {
    expect(HOLIDAY_THEME_CODES).toEqual(['default', 'christmas']);
    expect(DEFAULT_HOLIDAY_THEME).toBe(HOLIDAY_THEME.default);
  });

  it('each have tokens: :root for Default, a data-holiday block for every other one', () => {
    for (const code of HOLIDAY_THEME_CODES.filter((name) => name !== DEFAULT_HOLIDAY_THEME)) {
      expect(tokensCss, code).toContain(`:root[data-holiday='${code}']`);
    }
  });
});

describe('isHolidayThemeCode', () => {
  it('accepts a code the admin has tokens for', () => {
    expect(isHolidayThemeCode('christmas')).toBe(true);
  });

  it('refuses a code without tokens, such as one the api adds before the admin knows it', () => {
    expect(isHolidayThemeCode('lunar-new-year')).toBe(false);
  });
});

describe('toHolidayThemeCode', () => {
  it('keeps a known code', () => {
    expect(toHolidayThemeCode('christmas')).toBe('christmas');
  });

  it('turns an unknown code into Default', () => {
    expect(toHolidayThemeCode('lunar-new-year')).toBe('default');
  });

  it('turns no code into Default', () => {
    expect(toHolidayThemeCode(undefined)).toBe('default');
  });
});
