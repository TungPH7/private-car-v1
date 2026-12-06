import { type KeyboardEvent, type RefObject, useEffect, useState } from 'react';

// One selector, not a list: the items must come in the order of the page (menuitem, menuitemradio and the like).
const ITEM_SELECTOR = '[role^="menuitem"]:not(:disabled)';

type FocusTarget = 'first' | 'last';

export interface AccountMenuRefs {
  /** The block and its menu: a click outside it closes the menu. */
  rootRef: RefObject<HTMLElement | null>;
  buttonRef: RefObject<HTMLButtonElement | null>;
  menuRef: RefObject<HTMLElement | null>;
}

export interface UseAccountMenuResult {
  isOpen: boolean;
  toggle: () => void;
  /** Closes the menu and gives the focus back to the account block. */
  close: () => void;
  onButtonKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  onMenuKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

function itemsOf(menu: HTMLElement | null): HTMLElement[] {
  return menu ? [...menu.querySelectorAll<HTMLElement>(ITEM_SELECTOR)] : [];
}

// The keyboard of the menu button pattern of the WAI-ARIA Authoring Practices, for the account block (ADM-SET01.8):
// opening puts the focus on an item, the arrow keys, Home and End move it round the items, Esc closes the menu and
// gives the focus back to the block, Tab and a click outside close it.
// The component owns the refs and passes them in.
export function useAccountMenu({
  rootRef,
  buttonRef,
  menuRef,
}: AccountMenuRefs): UseAccountMenuResult {
  const [isOpen, setIsOpen] = useState(false);
  const [focusOnOpen, setFocusOnOpen] = useState<FocusTarget>('first');

  const open = (target: FocusTarget) => {
    setFocusOnOpen(target);
    setIsOpen(true);
  };

  const close = () => {
    setIsOpen(false);
    buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!isOpen) return;
    const items = itemsOf(menuRef.current);
    (focusOnOpen === 'first' ? items[0] : items.at(-1))?.focus();
  }, [isOpen, focusOnOpen, menuRef]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [isOpen, rootRef]);

  return {
    isOpen,
    toggle: () => {
      if (isOpen) close();
      else open('first');
    },
    close,
    onButtonKeyDown: (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        open(event.key === 'ArrowDown' ? 'first' : 'last');
      }
    },
    onMenuKeyDown: (event) => {
      const items = itemsOf(menuRef.current);
      const current = items.indexOf(document.activeElement as HTMLElement);
      const moveTo = (index: number) => {
        event.preventDefault();
        items[(index + items.length) % items.length]?.focus();
      };
      switch (event.key) {
        case 'ArrowDown':
          moveTo(current + 1);
          break;
        case 'ArrowUp':
          moveTo(current - 1);
          break;
        case 'Home':
          moveTo(0);
          break;
        case 'End':
          moveTo(items.length - 1);
          break;
        case 'Escape':
          event.preventDefault();
          close();
          break;
        case 'Tab':
          setIsOpen(false);
          break;
        default:
          break;
      }
    },
  };
}

/** The letter of the avatar: the first of the email, in capitals. */
export function initialOf(email: string): string {
  return email.charAt(0).toLocaleUpperCase();
}
