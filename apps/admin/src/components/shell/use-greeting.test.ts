import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GREETING, greetingAt, useGreeting } from './use-greeting';

// Local time of the device, as the greeting of ADM-SET01.9 reads it.
function at(hours: number, minutes = 0): Date {
  return new Date(2026, 11, 6, hours, minutes);
}

describe('greetingAt', () => {
  it('says good morning before 11:00', () => {
    expect(greetingAt(at(0))).toBe(GREETING.morning);
    expect(greetingAt(at(10, 59))).toBe(GREETING.morning);
  });

  it('says good afternoon from 11:00 to 17:59', () => {
    expect(greetingAt(at(11))).toBe(GREETING.afternoon);
    expect(greetingAt(at(17, 59))).toBe(GREETING.afternoon);
  });

  it('says good evening from 18:00', () => {
    expect(greetingAt(at(18))).toBe(GREETING.evening);
    expect(greetingAt(at(23, 59))).toBe(GREETING.evening);
  });
});

describe('useGreeting', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('follows the clock of the device while the page stays open', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(at(10, 59));

    const { result } = renderHook(() => useGreeting());
    expect(result.current).toBe(GREETING.morning);

    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe(GREETING.afternoon);
  });
});
