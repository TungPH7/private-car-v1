'use client';

import { type KeyboardEvent, useId, useRef, useState } from 'react';

/** What can take the focus inside the menu: its links and its buttons. */
const FOCUSABLE = 'a[href], button:not([disabled])';

/**
 * The behaviour of the mobile menu (USR-HOME01.7): a native `<dialog>` opened with `showModal()`, so the browser puts
 * it in the top layer, makes the page behind it inert and draws the scrim on `::backdrop`.
 *
 * - Opening moves the focus to "Close menu", not to the wordmark, the first control of the panel.
 * - "Close menu" and Escape close it; every way it closes gives the focus back to "Open menu". Escape is handled here
 *   rather than left to the `cancel` of the browser, which Chrome skips for a second Escape with no user activation in
 *   between.
 * - Tab and Shift+Tab wrap at the two ends of the panel, so the focus never leaves it for the browser's own controls.
 * - `search` is the query of the page, read when the menu opens, which the rows of the languages append so `gclid` and
 *   `utm_*` survive a change of language (AC12).
 */
export function useMobileMenu() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dialogId = useId();
  const openerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const openMenu = () => {
    setSearch(window.location.search);
    dialogRef.current?.showModal();
    setOpen(true);
    closeRef.current?.focus();
  };

  const closeMenu = () => {
    dialogRef.current?.close();
  };

  /** The `close` event of the dialog, whatever closed it. */
  const onClose = () => {
    setOpen(false);
    openerRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = focusable.at(0);
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return {
    open,
    search,
    dialogId,
    openerRef,
    dialogRef,
    closeRef,
    openMenu,
    closeMenu,
    onClose,
    onKeyDown,
  };
}
