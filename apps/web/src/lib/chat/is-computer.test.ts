import { describe, expect, it } from 'vitest';

import { isComputer } from '~/lib/chat/is-computer';

// LINE takes a message on a phone or a tablet only, so its link differs on a computer (AC14 of PCAR-152). An iPad says
// it is a Mac: only its touch screen tells them apart.

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';

describe('isComputer', () => {
  it.each([
    [
      'Windows',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0 Safari/537.36',
      0,
      true,
    ],
    ['a Windows laptop with a touch screen', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10, true],
    ['a Mac', MAC, 0, true],
    ['Linux', 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0.0.0 Safari/537.36', 0, true],
    ['an iPad that says it is a Mac', MAC, 5, false],
    ['an older iPad', 'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X)', 5, false],
    ['an iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148', 5, false],
    ['an Android phone', 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile Safari/537.36', 5, false],
    ['an Android tablet', 'Mozilla/5.0 (Linux; Android 14; SM-X710) Safari/537.36', 5, false],
  ])('AC14 knows %s', (_device, userAgent, maxTouchPoints, expected) => {
    expect(isComputer({ userAgent, maxTouchPoints })).toBe(expected);
  });
});
