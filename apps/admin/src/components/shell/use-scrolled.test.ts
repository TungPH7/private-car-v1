import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SCROLLED_PAST_PX, useScrolled } from './use-scrolled';

function scrollWindowTo(y: number) {
  act(() => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
    window.dispatchEvent(new Event('scroll'));
  });
}

describe('useScrolled', () => {
  afterEach(() => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  });

  it('is false at the top of the page', () => {
    const { result } = renderHook(() => useScrolled());

    expect(result.current).toBe(false);
  });

  it('stays false within 8px, so the bounce of an iPhone does not flash the glass', () => {
    const { result } = renderHook(() => useScrolled());

    scrollWindowTo(SCROLLED_PAST_PX);

    expect(result.current).toBe(false);
  });

  it('turns true once the page scrolls past 8px, and false again back at the top', () => {
    const { result } = renderHook(() => useScrolled());

    scrollWindowTo(SCROLLED_PAST_PX + 1);
    expect(result.current).toBe(true);

    scrollWindowTo(0);
    expect(result.current).toBe(false);
  });

  it('is true on mount when the page is already scrolled, as after a reload', () => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 300 });

    const { result } = renderHook(() => useScrolled());

    expect(result.current).toBe(true);
  });

  it('stops listening to the scroll of the window once unmounted', () => {
    const removeListener = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() => useScrolled());

    unmount();

    expect(removeListener).toHaveBeenCalledWith('scroll', expect.any(Function));
    removeListener.mockRestore();
  });
});
