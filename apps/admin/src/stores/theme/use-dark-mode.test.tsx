import { act, renderHook } from '@testing-library/react';
import { type PropsWithChildren } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { makeStore } from '@/stores/store';
import { StoreProvider } from '@/stores/store-provider';

import { useDarkMode } from './use-dark-mode';

function renderDarkMode(preferDark: boolean, store = makeStore()) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: preferDark,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
  );
  function Wrapper({ children }: PropsWithChildren) {
    return <StoreProvider store={store}>{children}</StoreProvider>;
  }
  return { store, ...renderHook(() => useDarkMode(), { wrapper: Wrapper }) };
}

describe('useDarkMode', () => {
  it('follows the colour scheme of the device until the admin chooses (AC20)', () => {
    expect(renderDarkMode(true).result.current.isDark).toBe(true);
    expect(renderDarkMode(false).result.current.isDark).toBe(false);
  });

  it('turns a dark device to light on the first toggle, and keeps the choice in the store', () => {
    const { result, store } = renderDarkMode(true);

    act(() => result.current.toggle());

    expect(result.current.isDark).toBe(false);
    expect(store.getState().theme.theme).toBe('light');
  });

  it('turns a light device to dark on the first toggle', () => {
    const { result, store } = renderDarkMode(false);

    act(() => result.current.toggle());

    expect(result.current.isDark).toBe(true);
    expect(store.getState().theme.theme).toBe('dark');
  });
});
