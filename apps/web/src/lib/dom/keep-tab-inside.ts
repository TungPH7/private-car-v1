/** What can take the focus inside a modal panel of the web: its links and its buttons. */
const FOCUSABLE = 'a[href], button:not([disabled])';

type TabKeyEvent = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'preventDefault'>;

/**
 * Keeps Tab and Shift+Tab inside a modal panel: each goes to the next control of the panel, or the one before, and wraps
 * at its two ends, so the focus never leaves it for the controls of the browser. Every step is made here and not by the
 * browser, as Safari leaves links out of Tab, and so would leave a panel that ends with links before its last one. For
 * the `keydown` of the panel.
 */
export function keepTabInside(event: TabKeyEvent, panel: HTMLElement): void {
  if (event.key !== 'Tab') return;
  const inOrder = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
  if (inOrder.length === 0) return;
  event.preventDefault();

  const controls = event.shiftKey ? inOrder.toReversed() : inOrder;
  const from = controls.findIndex((control) => control === document.activeElement);
  // A control that shows nowhere, such as one of a closed list, takes no focus: go on to the next one.
  for (const control of [...controls.slice(from + 1), ...controls.slice(0, from + 1)]) {
    control.focus();
    if (document.activeElement === control) return;
  }
}
