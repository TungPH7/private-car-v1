import { describe, expect, it } from 'vitest';

import { formatVnd } from './format-money';

describe('formatVnd', () => {
  it('writes dong the Vietnamese way, with dots and the symbol after', () => {
    expect(formatVnd(1_200_000, 'vi')).toMatch(/^1\.200\.000\s₫$/);
  });

  it('writes dong the English way, with commas and the symbol before', () => {
    expect(formatVnd(1_200_000, 'en')).toBe('₫1,200,000');
  });
});
