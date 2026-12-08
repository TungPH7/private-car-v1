import { useEffect, useState } from 'react';

import { type ParseKeys } from 'i18next';

import { type HolidayThemeCode } from '@/config/holiday-themes';
import {
  useApplyHolidayTheme,
  useHolidayThemes,
} from '@/features/holiday-theme/api/holiday-themes';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

// The logic of the Holiday theme picker (ADM-SET01.13–.17): which theme is in use, which one is chosen, whether
// "Apply" has anything to save, and what a failed save says. holiday-theme-picker.tsx only lays it out.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** The message of a failed save (ADM-SET01.16), as a key of the translations. */
export const SAVE_ERROR = {
  forbidden: 'holidayTheme.errors.forbidden',
  failed: 'holidayTheme.errors.saveFailed',
} as const satisfies Record<string, ParseKeys>;

export type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says: no right to change the theme for a 403 (AC26), and check the network then try again for
 * anything else. A 401 says nothing: the admin goes to sign in again instead.
 */
export function saveErrorKey(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  return SAVE_ERROR.failed;
}

export function useHolidayThemePicker() {
  const themes = useHolidayThemes();
  const apply = useApplyHolidayTheme();
  const { savedAt, markSaved, clear } = useSaveStatus();
  // The theme the admin picked, or null while it is the one in use.
  const [choice, setChoice] = useState<HolidayThemeCode | null>(null);

  const inUse = themes.data?.find((theme) => theme.active)?.code ?? null;
  const chosen = choice ?? inUse;
  const canApply = chosen !== null && chosen !== inUse && !apply.isPending;

  // The save status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  function submit() {
    if (!canApply) return;
    apply.mutate(chosen, {
      onSuccess: ({ changedAt }) => {
        markSaved(changedAt);
        setChoice(null);
      },
      onError: (error) => {
        // Signed out, or the session ended: sign in again, then the admin comes back to this page.
        if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
      },
    });
  }

  return {
    themes: themes.data ?? [],
    isLoading: themes.isPending,
    loadFailed: themes.isError,
    reload: () => void themes.refetch(),
    inUse,
    chosen,
    choose: setChoice,
    canApply,
    isSaving: apply.isPending,
    submit,
    saveErrorKey: apply.isError ? saveErrorKey(apply.error) : null,
    savedAt,
  };
}
