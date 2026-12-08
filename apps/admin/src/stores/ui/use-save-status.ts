import { useCallback } from 'react';

import { useAppDispatch, useAppSelector } from '@/stores/hooks';
import {
  clearSaveStatus as clearSaveStatusAction,
  markSaved as markSavedAction,
  selectSavedAt,
} from '@/stores/ui/ui-slice';

export interface UseSaveStatusResult {
  /** The instant of the last save, ISO-8601, or null before any save. */
  savedAt: string | null;
  markSaved: (savedAt: string) => void;
  clear: () => void;
}

// Domain-hook FACADE for the save status line of the top bar (ADM-SET01.10), see use-theme.ts for the rationale. A
// page that saves calls markSaved with the time the API gave; the top bar reads savedAt. The callbacks keep their
// identity across renders, so a page can clear the status in the cleanup of an effect when it unmounts.
export function useSaveStatus(): UseSaveStatusResult {
  const savedAt = useAppSelector(selectSavedAt);
  const dispatch = useAppDispatch();
  const markSaved = useCallback(
    (value: string) => {
      dispatch(markSavedAction(value));
    },
    [dispatch],
  );
  const clear = useCallback(() => {
    dispatch(clearSaveStatusAction());
  }, [dispatch]);
  return { savedAt, markSaved, clear };
}
