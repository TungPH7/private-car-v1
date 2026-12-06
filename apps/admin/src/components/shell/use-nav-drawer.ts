import { type RefObject, useEffect, useRef } from 'react';

import { useSidebar } from '@/stores/ui/use-sidebar';

/** From this width the sidebar sits in the page, so an open drawer has no reason to stay (ADM-SET01.1). */
const SIDEBAR_IN_PAGE_QUERY = '(min-width: 761px)';

// The drawer of ADM-SET01.19 is a modal <dialog> driven by the sidebar state of the store: showModal() makes the rest
// of the page inert, keeps the focus inside, closes on Esc, and gives the focus back to "Open menu" once closed.
// Returns the ref of the <dialog>.
export function useNavDrawer(): RefObject<HTMLDialogElement | null> {
  const { isOpen, close } = useSidebar();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  // Esc closes the dialog by itself, which fires "close". A click on the dialog itself lands on the dimmed page
  // around the panel; a click on a link chooses an item. Both close it. The listeners sit on the element, not in the
  // JSX: the dialog is no control of its own, and Esc is its keyboard way out.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const closeOnClick = (event: MouseEvent) => {
      const target = event.target;
      if (target === dialog || (target instanceof Element && target.closest('a'))) close();
    };
    dialog.addEventListener('close', close);
    dialog.addEventListener('click', closeOnClick);
    return () => {
      dialog.removeEventListener('close', close);
      dialog.removeEventListener('click', closeOnClick);
    };
  }, [close]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const sidebarInPage = window.matchMedia(SIDEBAR_IN_PAGE_QUERY);
    const closeInPage = () => {
      if (sidebarInPage.matches) close();
    };
    sidebarInPage.addEventListener('change', closeInPage);
    return () => sidebarInPage.removeEventListener('change', closeInPage);
  }, [isOpen, close]);

  return dialogRef;
}
