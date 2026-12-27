import { type KeyboardEvent, useId, useRef } from 'react';

/** The keys of the Tabs pattern of ARIA, and the step each one takes from the tab in focus. */
export const KEY_MOVES = {
  ArrowRight: 'next',
  ArrowLeft: 'previous',
  Home: 'first',
  End: 'last',
} as const;

type Move = (typeof KEY_MOVES)[keyof typeof KEY_MOVES];

export function isMoveKey(key: string): key is keyof typeof KEY_MOVES {
  return Object.hasOwn(KEY_MOVES, key);
}

/** The index a move reaches from `from` in a row of `count` tabs: the arrows wrap around the ends. */
export function targetIndex(move: Move, from: number, count: number): number {
  switch (move) {
    case 'next':
      return (from + 1) % count;
    case 'previous':
      return (from - 1 + count) % count;
    case 'first':
      return 0;
    case 'last':
      return count - 1;
  }
}

interface UseLanguageTabsResult {
  tabId: (value: string) => string;
  panelId: (value: string) => string;
  /** The ref callback of the tab at `index`, so a key can move the focus to it. */
  tabRef: (index: number) => (element: HTMLButtonElement | null) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

// The keyboard of the Tabs pattern of ARIA, with automatic activation: Arrow Left and Right select the previous or
// next tab and wrap at the ends, Home and End the first and last one, and the focus follows the selection. Other keys
// are left to the page.
export function useLanguageTabs(
  values: readonly string[],
  selected: string,
  onSelect: (value: string) => void,
): UseLanguageTabsResult {
  const baseId = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!isMoveKey(event.key) || values.length === 0) return;
    event.preventDefault();
    const from = Math.max(values.indexOf(selected), 0);
    const to = targetIndex(KEY_MOVES[event.key], from, values.length);
    const value = values[to];
    if (value === undefined) return;
    onSelect(value);
    tabs.current[to]?.focus();
  };

  return {
    tabId: (value) => `${baseId}-tab-${value}`,
    panelId: (value) => `${baseId}-panel-${value}`,
    tabRef: (index) => (element) => {
      tabs.current[index] = element;
    },
    onKeyDown,
  };
}
