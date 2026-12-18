import { afterEach, describe, expect, it, vi } from 'vitest';

import { markNotice, markSaved, STATUS_NOTICE } from '@/stores/ui/ui-slice';
import { act, renderWithProviders, screen, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { NAV_DRAWER_ID } from './nav-drawer';
import { TopBar } from './top-bar';

const WEB_URL = 'https://private-car-v1-dev.ao.t2g.io.vn';

function renderTopBar(webUrl: string | null = WEB_URL) {
  return renderWithProviders(<TopBar webUrl={webUrl} />, { route: '/settings/holiday-theme' });
}

describe('TopBar', () => {
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  });

  it('greets by the clock of the device (ADM-SET01.9, AC8)', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 6, 9, 0));

    renderTopBar();

    expect(within(screen.getByRole('banner')).getByText('Good morning')).toBeInTheDocument();
  });

  it('greets in Vietnamese in the evening', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 6, 19, 30));
    await testI18n.changeLanguage('vi');

    renderTopBar();

    expect(screen.getByText('Chào buổi tối')).toBeInTheDocument();
  });

  it('keeps the status line empty until a page saves, then shows the time of the save (ADM-SET01.10)', () => {
    const { store } = renderTopBar();
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();

    act(() => {
      store.dispatch(markSaved(new Date(2026, 11, 6, 10, 42).toISOString()));
    });

    expect(status).toHaveTextContent('Saved at 10:42 · the web updates in a few seconds');
  });

  it('shows "Place deleted" on the status line once a place is deleted (ADM-ROUT04.17)', () => {
    const { store } = renderTopBar();

    act(() => {
      store.dispatch(markNotice(STATUS_NOTICE.placeDeleted));
    });

    expect(screen.getByRole('status')).toHaveTextContent('Place deleted');
  });

  it('opens the web of the same environment in a new tab (ADM-SET01.11, AC11)', () => {
    renderTopBar();

    const viewOnWeb = screen.getByRole('link', { name: 'View on web (opens in a new tab)' });
    expect(viewOnWeb).toHaveAttribute('href', WEB_URL);
    expect(viewOnWeb).toHaveAttribute('target', '_blank');
    expect(viewOnWeb).toHaveAttribute('rel', 'noopener');
  });

  it('has no "View on web" without a URL of the web', () => {
    renderTopBar(null);

    expect(screen.queryByRole('link', { name: /View on web/ })).not.toBeInTheDocument();
  });

  it('opens the navigation drawer from "Open menu" (ADM-SET01.19, AC9)', async () => {
    const { user, store } = renderTopBar();
    const openMenu = screen.getByRole('button', { name: 'Open menu' });
    expect(openMenu).toHaveAttribute('aria-expanded', 'false');
    expect(openMenu).toHaveAttribute('aria-controls', NAV_DRAWER_ID);

    await user.click(openMenu);

    expect(store.getState().ui.sidebarOpen).toBe(true);
    expect(openMenu).toHaveAttribute('aria-expanded', 'true');
  });

  it('names the page in view, for the mobile layout (ADM-SET01.20)', () => {
    renderTopBar();

    expect(within(screen.getByRole('banner')).getByText('Holiday theme')).toBeInTheDocument();
  });

  it('marks itself scrolled once the page scrolls past 8px, so its glass shows (ADM-SET01.22, PCAR-100)', () => {
    renderTopBar();
    const bar = screen.getByRole('banner');
    expect(bar).not.toHaveAttribute('data-scrolled');

    act(() => {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 300 });
      window.dispatchEvent(new Event('scroll'));
    });
    expect(bar).toHaveAttribute('data-scrolled', 'true');

    act(() => {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
      window.dispatchEvent(new Event('scroll'));
    });
    expect(bar).not.toHaveAttribute('data-scrolled');
  });

  it('names a page outside the navigation by the title it gives, such as Not found (ADM-ERR01.2)', () => {
    renderWithProviders(<TopBar webUrl={WEB_URL} title="Page not found" />, { route: '/products' });

    expect(within(screen.getByRole('banner')).getByText('Page not found')).toBeInTheDocument();
  });
});
