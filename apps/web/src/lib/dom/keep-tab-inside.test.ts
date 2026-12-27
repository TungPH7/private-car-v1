import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { keepTabInside } from '~/lib/dom/keep-tab-inside';

// Tab in a modal panel, the mobile menu (AC3 of PCAR-8) and the sheet of the app chooser (AC13 of PCAR-152).

let panel: HTMLElement;

beforeEach(() => {
  panel = document.createElement('div');
  panel.innerHTML =
    '<button id="first"></button><button disabled></button><a id="middle" href="/en"></a><button id="last"></button><a></a>';
  document.body.append(panel);
  panel.addEventListener('keydown', (event) => keepTabInside(event, panel));
});

afterEach(() => panel.remove());

/** Presses a key on a control of the panel; whether the panel took it, and what has the focus after it. */
function press(id: string, init: KeyboardEventInit) {
  const control = document.getElementById(id);
  control?.focus();
  const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });
  control?.dispatchEvent(event);
  return { taken: event.defaultPrevented, focused: document.activeElement?.id };
}

describe('keepTabInside', () => {
  it.each([
    ['Tab on the last control goes to the first', 'last', { key: 'Tab' }, true, 'first'],
    [
      'Shift+Tab on the first control goes to the last',
      'first',
      { key: 'Tab', shiftKey: true },
      true,
      'last',
    ],
    ['Tab between the two ends is left to the browser', 'middle', { key: 'Tab' }, false, 'middle'],
    ['Tab on the first control is left to the browser', 'first', { key: 'Tab' }, false, 'first'],
    ['any other key is left alone', 'last', { key: 'Enter' }, false, 'last'],
  ])('AC13 %s', (_case, id, init, taken, focused) => {
    expect(press(id, init)).toEqual({ taken, focused });
  });

  it('leaves the key alone in a panel with nothing to focus', () => {
    panel.innerHTML = '';
    const event = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });

    keepTabInside(event, panel);

    expect(event.defaultPrevented).toBe(false);
  });
});
