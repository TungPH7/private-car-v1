'use client';

import { type FocusEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

/**
 * The behaviour of the language switcher, a disclosure (USR-HOME01.5): the button opens and closes the list; Escape, a
 * click outside or a choice closes it, and Escape gives the focus back to the button; the focus leaving it closes it
 * too.
 *
 * Each row is a plain link: the browser loads the page in its language in full, on purpose, not a soft navigation.
 * `<html>` is in the `[locale]` layout, and a client render of it drops the `data-mode` next-themes set before the first
 * frame, which flashes the light theme. `search` is the query of the page, read when the list opens, which the rows
 * append so `gclid` and `utm_*` survive a change of language (AC12), in a new tab too.
 */
export function useLanguageSwitcher() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [align, setAlign] = useState<ListAlignment>('end');
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // A click outside closes the list. Subscribed only while it is open.
  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
    };
  }, [open]);

  const toggle = () => {
    if (!open) {
      setSearch(window.location.search);
      setAlign(listAlignment(buttonRef.current, listRef.current));
    }
    setOpen(!open);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault();
    setOpen(false);
    buttonRef.current?.focus();
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && rootRef.current?.contains(next)) return;
    setOpen(false);
  };

  const close = () => {
    setOpen(false);
  };

  return {
    open,
    search,
    align,
    listId,
    rootRef,
    buttonRef,
    listRef,
    toggle,
    close,
    onKeyDown,
    onBlur,
  };
}

/** Which edge of the button the list lines up with. */
export type ListAlignment = 'start' | 'end';

/**
 * The list opens on the end of its button, as in the header, where the button sits on the right. When the left of the
 * screen has no room for the list, at least --menu-min-w wide, it opens on the start of the button instead, so it never
 * leaves the screen. The pages of the web are all left to right.
 */
function listAlignment(button: HTMLElement | null, list: HTMLElement | null): ListAlignment {
  if (!button || !list) return 'end';
  const listWidth = Number.parseFloat(getComputedStyle(list).minWidth) || 0;
  return button.getBoundingClientRect().right >= listWidth ? 'end' : 'start';
}
