import { describe, expect, it } from 'vitest';

import { COLOR_MODE, resolveColorMode } from './color-mode';

describe('resolveColorMode', () => {
  it('keeps an explicit choice whatever the system prefers', () => {
    expect(resolveColorMode('light', true)).toBe(COLOR_MODE.light);
    expect(resolveColorMode('dark', false)).toBe(COLOR_MODE.dark);
  });

  it('follows the system preference for the system theme', () => {
    expect(resolveColorMode('system', true)).toBe(COLOR_MODE.dark);
    expect(resolveColorMode('system', false)).toBe(COLOR_MODE.light);
  });
});
