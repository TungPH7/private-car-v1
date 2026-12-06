import { describe, expect, it } from 'vitest';

import {
  clearSaveStatus,
  closeSidebar,
  markSaved,
  openSidebar,
  toggleSidebar,
  uiReducer,
  type UiState,
} from './ui-slice';

const CLOSED: UiState = { sidebarOpen: false, savedAt: null };

describe('ui slice', () => {
  it('opens, closes and toggles the sidebar', () => {
    expect(uiReducer(CLOSED, openSidebar())).toEqual({ ...CLOSED, sidebarOpen: true });
    expect(uiReducer({ ...CLOSED, sidebarOpen: true }, closeSidebar())).toEqual(CLOSED);
    expect(uiReducer(CLOSED, toggleSidebar())).toEqual({ ...CLOSED, sidebarOpen: true });
    expect(uiReducer({ ...CLOSED, sidebarOpen: true }, toggleSidebar())).toEqual(CLOSED);
  });

  it('starts with no save to report', () => {
    expect(uiReducer(undefined, { type: '@@INIT' })).toEqual(CLOSED);
  });

  it('keeps the moment of the last save, which the status line of the top bar shows', () => {
    const saved = uiReducer(CLOSED, markSaved('2026-12-06T03:42:00Z'));

    expect(saved.savedAt).toBe('2026-12-06T03:42:00Z');
    expect(uiReducer(saved, clearSaveStatus()).savedAt).toBeNull();
  });
});
