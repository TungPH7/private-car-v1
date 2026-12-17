import { describe, expect, it } from 'vitest';

import {
  clearSaveStatus,
  closeSidebar,
  markNotice,
  markSaved,
  openSidebar,
  STATUS_NOTICE,
  toggleSidebar,
  uiReducer,
  type UiState,
} from './ui-slice';

const CLOSED: UiState = { sidebarOpen: false, savedAt: null, notice: null };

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

  it('keeps a notice of a step that is no save, such as a deleted place, in place of the save time', () => {
    const saved = uiReducer(CLOSED, markSaved('2026-12-06T03:42:00Z'));

    const deleted = uiReducer(saved, markNotice(STATUS_NOTICE.placeDeleted));

    expect(deleted).toEqual({ ...CLOSED, notice: STATUS_NOTICE.placeDeleted });
  });

  it('replaces a notice with the time of a later save', () => {
    const deleted = uiReducer(CLOSED, markNotice(STATUS_NOTICE.placeDeleted));

    const saved = uiReducer(deleted, markSaved('2026-12-06T03:42:00Z'));

    expect(saved).toEqual({ ...CLOSED, savedAt: '2026-12-06T03:42:00Z' });
  });

  it('clears a notice with the status line', () => {
    const deleted = uiReducer(CLOSED, markNotice(STATUS_NOTICE.placeDeleted));

    expect(uiReducer(deleted, clearSaveStatus())).toEqual(CLOSED);
  });
});
