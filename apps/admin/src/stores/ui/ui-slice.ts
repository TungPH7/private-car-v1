import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** A step that is no save, which the status line of the top bar names in place of the time of a save. */
export const STATUS_NOTICE = {
  /** A place was deleted; the Places page says so once it opens (ADM-ROUT04.17). */
  placeDeleted: 'placeDeleted',
} as const;

export type StatusNotice = (typeof STATUS_NOTICE)[keyof typeof STATUS_NOTICE];

// Ephemeral UI state — intentionally NOT persisted (unlike theme). A fresh visit
// starts with the sidebar closed and no save to report.
export interface UiState {
  /** The navigation drawer of the mobile layout (ADM-SET01.19). */
  sidebarOpen: boolean;
  /**
   * When the page last saved, as the ISO-8601 instant the API returned, or null before any save. The top bar shows it
   * as the save status line (ADM-SET01.10); a page that saves sets it.
   */
  savedAt: string | null;
  /** A step that is no save, such as a deleted place, or null. The status line shows one of savedAt and notice. */
  notice: StatusNotice | null;
}

const initialState: UiState = { sidebarOpen: false, savedAt: null, notice: null };

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    openSidebar: (state) => {
      state.sidebarOpen = true;
    },
    closeSidebar: (state) => {
      state.sidebarOpen = false;
    },
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
    },
    markSaved: (state, action: PayloadAction<string>) => {
      state.savedAt = action.payload;
      state.notice = null;
    },
    markNotice: (state, action: PayloadAction<StatusNotice>) => {
      state.notice = action.payload;
      state.savedAt = null;
    },
    clearSaveStatus: (state) => {
      state.savedAt = null;
      state.notice = null;
    },
  },
  selectors: {
    selectSidebarOpen: (state) => state.sidebarOpen,
    selectSavedAt: (state) => state.savedAt,
    selectNotice: (state) => state.notice,
  },
});

export const { openSidebar, closeSidebar, toggleSidebar, markSaved, markNotice, clearSaveStatus } =
  uiSlice.actions;
export const { selectSidebarOpen, selectSavedAt, selectNotice } = uiSlice.selectors;
export const uiReducer = uiSlice.reducer;
