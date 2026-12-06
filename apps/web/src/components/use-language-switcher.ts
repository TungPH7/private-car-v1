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
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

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
    if (!open) setSearch(window.location.search);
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

  return { open, search, listId, rootRef, buttonRef, toggle, close, onKeyDown, onBlur };
}
