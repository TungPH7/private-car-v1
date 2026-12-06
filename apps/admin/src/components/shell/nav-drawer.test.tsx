import { describe, expect, it } from 'vitest';

import { openSidebar } from '@/stores/ui/ui-slice';
import { act, fireEvent, renderWithProviders, screen } from '@/testing/render';

import { NAV_DRAWER_ID, NavDrawer } from './nav-drawer';

function renderDrawer() {
  const rendered = renderWithProviders(
    <NavDrawer label="Admin navigation">
      <a href="/settings/holiday-theme">Holiday theme</a>
    </NavDrawer>,
  );
  const dialog = rendered.container.querySelector('dialog');
  if (!dialog) throw new Error('The drawer renders no <dialog>');
  const open = () => {
    act(() => {
      rendered.store.dispatch(openSidebar());
    });
  };
  return { ...rendered, dialog, open };
}

describe('NavDrawer', () => {
  it('is a closed modal dialog until "Open menu" (ADM-SET01.19)', () => {
    const { dialog } = renderDrawer();

    expect(dialog).toHaveAttribute('id', NAV_DRAWER_ID);
    expect(dialog).toHaveAttribute('aria-label', 'Admin navigation');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog.open).toBe(false);
  });

  it('opens as a modal when the sidebar opens', () => {
    const { dialog, open } = renderDrawer();

    open();

    expect(dialog.open).toBe(true);
  });

  it('closes on Esc, which closes the dialog in the browser (AC9)', () => {
    const { dialog, open, store } = renderDrawer();
    open();

    act(() => {
      dialog.close();
    });

    expect(store.getState().ui.sidebarOpen).toBe(false);
  });

  it('closes on a click on the dimmed page around it', () => {
    const { dialog, open, store } = renderDrawer();
    open();

    fireEvent.click(dialog);

    expect(store.getState().ui.sidebarOpen).toBe(false);
    expect(dialog.open).toBe(false);
  });

  it('closes when an item is chosen', () => {
    const { dialog, open, store } = renderDrawer();
    open();

    fireEvent.click(screen.getByRole('link', { name: 'Holiday theme' }));

    expect(store.getState().ui.sidebarOpen).toBe(false);
    expect(dialog.open).toBe(false);
  });
});
