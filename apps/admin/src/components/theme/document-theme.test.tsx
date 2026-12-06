import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderWithProviders } from '@/testing/render';
import { setTheme } from '@/stores/theme/theme-slice';

import { DocumentTheme } from './document-theme';

// A matchMedia whose `prefers-color-scheme: dark` answer the test sets and changes.
function stubColorScheme(prefersDark: boolean) {
  let matches = prefersDark;
  const listeners = new Set<() => void>();
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        get matches() {
          return query === '(prefers-color-scheme: dark)' ? matches : false;
        },
        media: query,
        onchange: null,
        addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }) as unknown as MediaQueryList,
  );
  return {
    change(next: boolean) {
      matches = next;
      for (const listener of listeners) listener();
    },
    listenerCount: () => listeners.size,
  };
}

const html = document.documentElement;

describe('DocumentTheme', () => {
  beforeEach(() => {
    delete html.dataset['mode'];
  });

  afterEach(() => {
    delete html.dataset['mode'];
  });

  it('sets data-mode="dark" on <html> when the admin chose dark', () => {
    stubColorScheme(false);
    renderWithProviders(<DocumentTheme />, { preloadedState: { theme: { theme: 'dark' } } });
    expect(html.dataset['mode']).toBe('dark');
  });

  it('sets data-mode="light" on <html> when the admin chose light, whatever the system prefers', () => {
    stubColorScheme(true);
    renderWithProviders(<DocumentTheme />, { preloadedState: { theme: { theme: 'light' } } });
    expect(html.dataset['mode']).toBe('light');
  });

  it('follows the system colour scheme when the admin chose nothing yet', () => {
    stubColorScheme(true);
    renderWithProviders(<DocumentTheme />, { preloadedState: { theme: { theme: 'system' } } });
    expect(html.dataset['mode']).toBe('dark');
  });

  it('follows a change of the system colour scheme while it runs', () => {
    const scheme = stubColorScheme(false);
    renderWithProviders(<DocumentTheme />, { preloadedState: { theme: { theme: 'system' } } });
    expect(html.dataset['mode']).toBe('light');

    act(() => scheme.change(true));

    expect(html.dataset['mode']).toBe('dark');
  });

  it('changes data-mode as soon as the theme in the store changes', () => {
    stubColorScheme(false);
    const { store } = renderWithProviders(<DocumentTheme />, {
      preloadedState: { theme: { theme: 'light' } },
    });

    act(() => {
      store.dispatch(setTheme('dark'));
    });

    expect(html.dataset['mode']).toBe('dark');
  });

  it('stops listening to the system colour scheme when it unmounts', () => {
    const scheme = stubColorScheme(false);
    const { unmount } = renderWithProviders(<DocumentTheme />, {
      preloadedState: { theme: { theme: 'system' } },
    });
    expect(scheme.listenerCount()).toBe(1);

    unmount();

    expect(scheme.listenerCount()).toBe(0);
  });

  it('renders nothing', () => {
    stubColorScheme(false);
    const { container } = renderWithProviders(<DocumentTheme />);
    expect(container).toBeEmptyDOMElement();
  });
});
