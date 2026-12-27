import { type RefObject, useEffect, useRef } from 'react';

/** What Tab may reach in the dialog: its enabled buttons, links and fields. */
const FOCUSABLE =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

interface UseConfirmDialogResult<Initial extends HTMLElement> {
  dialogRef: RefObject<HTMLDialogElement | null>;
  /** What takes the focus when the dialog opens: Cancel, which does no harm, or the first field of a form. */
  initialFocusRef: RefObject<Initial | null>;
}

/** Tab and Shift+Tab wrap around the ends of the dialog instead of leaving it. */
function keepTabInside(dialog: HTMLDialogElement, event: KeyboardEvent) {
  const focusable = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = focusable.at(0);
  const last = focusable.at(-1);
  if (!first || !last) return;
  const active = document.activeElement;
  const outside = !dialog.contains(active);
  if (event.shiftKey && (active === first || outside)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || outside)) {
    event.preventDefault();
    first.focus();
  }
}

// The modal behaviour of ConfirmDialog, and of a dialog with a form (ADM-INFO03.5). showModal() makes the rest of the
// page inert in the browser; this hook adds what the design asks on top of it (ADM-ROUT04.17), the same in every browser:
// - on open, the focus goes to the element of `initialFocusRef`, and the element that had it is kept;
// - Tab and Shift+Tab wrap inside the dialog, instead of leaving it for the address bar;
// - Esc asks the owner to close, and the dialog closes when `open` turns false;
// - on close, the focus goes back to the element that opened it.
// When the browser closes the dialog by itself, the owner hears it through onCancel, so `open` follows. The listeners
// sit on the element, not in the JSX, as in useNavDrawer: the dialog is no control of its own.
export function useConfirmDialog<Initial extends HTMLElement = HTMLButtonElement>(
  open: boolean,
  onCancel: () => void,
): UseConfirmDialogResult<Initial> {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const initialFocusRef = useRef<Initial>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCancelRef = useRef(onCancel);

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (dialog.open) return;
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      initialFocusRef.current?.focus();
      return;
    }
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    if (dialog.open) dialog.close();
    if (target?.isConnected) target.focus();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancelRef.current();
      } else if (event.key === 'Tab') {
        keepTabInside(dialog, event);
      }
    };
    // The browser's own close request (Esc, the back gesture) fires "cancel": the owner decides, through `open`.
    const onCancelRequest = (event: Event) => {
      event.preventDefault();
      onCancelRef.current();
    };
    // Closed while the owner still holds it open: the browser closed it without asking.
    const onClose = () => {
      if (returnFocusRef.current) onCancelRef.current();
    };
    dialog.addEventListener('keydown', onKeyDown);
    dialog.addEventListener('cancel', onCancelRequest);
    dialog.addEventListener('close', onClose);
    return () => {
      dialog.removeEventListener('keydown', onKeyDown);
      dialog.removeEventListener('cancel', onCancelRequest);
      dialog.removeEventListener('close', onClose);
    };
  }, []);

  return { dialogRef, initialFocusRef };
}
