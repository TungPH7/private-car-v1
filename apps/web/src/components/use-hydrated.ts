'use client';

import { useSyncExternalStore } from 'react';

const subscribeNoop = () => () => {};

/**
 * Whether React has hydrated the page: `false` on the server and during hydration, then `true`. A component that shows
 * a value only the browser knows, such as the theme next-themes reads from localStorage, renders the server's HTML
 * first and the real value right after, with no hydration mismatch. `useSyncExternalStore` does it without an effect
 * that sets state, which the React Compiler rules refuse.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}
