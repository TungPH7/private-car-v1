/** What can take the focus inside a modal panel of the web: its links and its buttons. */
const FOCUSABLE = 'a[href], button:not([disabled])';

type TabKeyEvent = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'preventDefault'>;

/**
 * Keeps Tab and Shift+Tab inside a modal panel: they wrap at its two ends, so the focus never leaves it for the
 * controls of the browser. For the `keydown` of the panel.
 */
export function keepTabInside(event: TabKeyEvent, panel: HTMLElement): void {
  if (event.key !== 'Tab') return;
  const focusable = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = focusable.at(0);
  const last = focusable.at(-1);
  if (!first || !last) return;
  const [end, start] = event.shiftKey ? [first, last] : [last, first];
  if (document.activeElement !== end) return;
  event.preventDefault();
  start.focus();
}
