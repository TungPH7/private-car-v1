import { act, renderHook } from '@testing-library/react';
import { type PropsWithChildren } from 'react';
import { describe, expect, it } from 'vitest';

import { makeStore } from '@/stores/store';
import { STATUS_NOTICE } from '@/stores/ui/ui-slice';
import { StoreProvider } from '@/stores/store-provider';

import { useSaveStatus } from './use-save-status';

describe('useSaveStatus', () => {
  it('lets a page that saves report the moment of the save, for the top bar (ADM-SET01.10)', () => {
    const store = makeStore();
    function Wrapper({ children }: PropsWithChildren) {
      return <StoreProvider store={store}>{children}</StoreProvider>;
    }
    const { result } = renderHook(() => useSaveStatus(), { wrapper: Wrapper });
    expect(result.current.savedAt).toBeNull();

    act(() => result.current.markSaved('2026-12-06T03:42:00Z'));
    expect(result.current.savedAt).toBe('2026-12-06T03:42:00Z');

    act(() => result.current.clear());
    expect(result.current.savedAt).toBeNull();
  });

  it('lets a page report a step that is no save, such as a deleted place (ADM-ROUT04.17)', () => {
    const store = makeStore();
    function Wrapper({ children }: PropsWithChildren) {
      return <StoreProvider store={store}>{children}</StoreProvider>;
    }
    const { result } = renderHook(() => useSaveStatus(), { wrapper: Wrapper });

    act(() => result.current.markNotice(STATUS_NOTICE.placeDeleted));
    expect(result.current.notice).toBe(STATUS_NOTICE.placeDeleted);

    act(() => result.current.clear());
    expect(result.current.notice).toBeNull();
  });
});

describe('useSaveStatus callbacks', () => {
  it('keeps the same functions across renders, so an effect can depend on them', () => {
    const store = makeStore();
    function Wrapper({ children }: PropsWithChildren) {
      return <StoreProvider store={store}>{children}</StoreProvider>;
    }
    const { result, rerender } = renderHook(() => useSaveStatus(), { wrapper: Wrapper });
    const first = result.current;

    act(() => result.current.markSaved('2026-12-06T03:42:00Z'));
    rerender();

    expect(result.current.markSaved).toBe(first.markSaved);
    expect(result.current.clear).toBe(first.clear);
  });
});
