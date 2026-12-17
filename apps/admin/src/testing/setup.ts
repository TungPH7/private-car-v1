import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

import { server } from './msw/server';
import { testI18n } from './test-i18n';

// jsdom lacks a few browser APIs some libraries touch — polyfill the common one
// (matchMedia) so component tests don't crash on it.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }),
});

// jsdom has no ResizeObserver; @tanstack/react-virtual (folder 17, <VirtualList>)
// constructs one to watch its scroll element. A no-op stub is enough: the
// virtualizer also measures synchronously via offsetHeight (which virtual-list.
// test.tsx mocks) on mount and on each row's ref, so it never needs a resize event.
class ResizeObserverStub {
  observe(): void {
    /* no-op */
  }
  unobserve(): void {
    /* no-op */
  }
  disconnect(): void {
    /* no-op */
  }
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub);

// jsdom has <dialog> but neither showModal() nor close() (the navigation drawer, ADM-SET01.19). The stub keeps what
// the drawer relies on: open reflects the state, and close() fires "close" as the browser does, also after Esc. Focus
// trapping and the Esc key itself are the browser's; the E2E of AC9 checks them in Chromium.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}

// jsdom has no object URLs (the preview of a chosen image, ADM-ROUT04.8). Each call gives a URL of its own, as the
// browser does; revoking one does nothing here. A test spies on them to check what the field creates and revokes.
let objectUrls = 0;
Object.defineProperty(URL, 'createObjectURL', {
  configurable: true,
  writable: true,
  value: (): string => {
    objectUrls += 1;
    return `blob:http://localhost:3000/preview-${String(objectUrls)}`;
  },
});
Object.defineProperty(URL, 'revokeObjectURL', {
  configurable: true,
  writable: true,
  value: (): void => undefined,
});

// MSW: mock the network for the whole suite; fail loudly on any unhandled request
// so a missing handler is obvious instead of a silent hang.
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  cleanup(); // unmount React trees (RTL auto-cleanup needs globals; we import explicitly)
  server.resetHandlers();
  localStorage.clear();
  void testI18n.changeLanguage('en'); // reset language between tests
});

afterAll(() => {
  server.close();
});
