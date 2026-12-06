import { type ReactNode } from 'react';

import { useNavDrawer } from './use-nav-drawer';

/** The id "Open menu" points to with aria-controls. */
export const NAV_DRAWER_ID = 'nav-drawer';

interface NavDrawerProps {
  /** The accessible name of the dialog. */
  label: string;
  children: ReactNode;
}

// ADM-SET01.19: below 761px the sidebar opens as a drawer from the left, over a dimmed page. Esc, a click on the
// dimmed page or the choice of an item closes it.
export function NavDrawer({ label, children }: NavDrawerProps) {
  const dialogRef = useNavDrawer();

  return (
    <dialog
      ref={dialogRef}
      id={NAV_DRAWER_ID}
      className="drawer"
      aria-label={label}
      aria-modal="true"
    >
      {children}
    </dialog>
  );
}
