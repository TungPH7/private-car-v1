import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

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
}

const initialState: UiState = { sidebarOpen: false, savedAt: null };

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
    },
    clearSaveStatus: (state) => {
      state.savedAt = null;
    },
  },
  selectors: {
    selectSidebarOpen: (state) => state.sidebarOpen,
    selectSavedAt: (state) => state.savedAt,
  },
});

export const { openSidebar, closeSidebar, toggleSidebar, markSaved, clearSaveStatus } =
  uiSlice.actions;
export const { selectSidebarOpen, selectSavedAt } = uiSlice.selectors;
export const uiReducer = uiSlice.reducer;
