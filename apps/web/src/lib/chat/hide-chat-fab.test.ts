import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hideChatFabInView } from '~/lib/chat/hide-chat-fab';

// The floating contact button hides while the button that sends a WhatsApp form is on the screen (AC16 of PCAR-152).
// jsdom has no layout and no IntersectionObserver, so the test says when the button is in view.

let report: IntersectionObserverCallback;
const observe = vi.fn();
const disconnect = vi.fn();

class FakeObserver {
  constructor(callback: IntersectionObserverCallback) {
    report = callback;
  }
  observe = observe;
  disconnect = disconnect;
}

/** The browser reports the button in or out of view, once for each change since the last frame. */
const seen = (...inView: boolean[]) =>
  report(
    inView.map((isIntersecting) => ({ isIntersecting }) as IntersectionObserverEntry),
    {} as IntersectionObserver,
  );

const isMarked = () => document.documentElement.hasAttribute('data-whatsapp-form-in-view');

beforeEach(() => vi.stubGlobal('IntersectionObserver', FakeObserver));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('hideChatFabInView', () => {
  it('AC16 marks the page while the button is on the screen, and no longer once it is out of it', () => {
    const button = document.createElement('button');
    const stop = hideChatFabInView(button);
    expect(observe).toHaveBeenCalledExactlyOnceWith(button);
    expect(isMarked()).toBe(false);

    seen(true);
    expect(isMarked()).toBe(true);

    seen(false);
    expect(isMarked()).toBe(false);

    seen(false, true);
    expect(isMarked()).toBe(true);
    stop?.();
  });

  it('AC16 leaves no mark when the form leaves the page', () => {
    const stop = hideChatFabInView(document.createElement('button'));
    seen(true);

    stop?.();

    expect(isMarked()).toBe(false);
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('does nothing for the button React takes away', () => {
    expect(hideChatFabInView(null)).toBeUndefined();
    expect(observe).not.toHaveBeenCalled();
  });
});
