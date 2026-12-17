import { useEffect, useState } from 'react';

import { type ParseKeys } from 'i18next';

import {
  isExchangeRateConflict,
  isVndPerUsdRefused,
  useExchangeRate,
  useSaveExchangeRate,
} from '@/features/exchange-rate/api/exchange-rate';
import {
  formatApproxUsd,
  PREVIEW_VND,
  usdFromVnd,
} from '@/features/exchange-rate/model/usd-preview';
import {
  formatVndPerUsd,
  readVndPerUsd,
  type VndPerUsdInput,
} from '@/features/exchange-rate/model/vnd-per-usd';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { type Locale } from '@/lib/i18n/config';
import { formatVnd } from '@/lib/i18n/format-money';
import { useLocale } from '@/lib/i18n/use-locale';
import { useSaveStatus } from '@/stores/ui/use-save-status';

// The logic of the Exchange rate form (ADM-SET02.4–.9): the text of the field, whether it is a rate, its USD preview,
// whether "Save" has anything to save, and what a failed save says. exchange-rate-form.tsx only lays it out.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** The message of a failed save under "Save" (ADM-SET02.9), as a key of the namespace exchange-rate. */
export const SAVE_ERROR = {
  forbidden: 'errors.forbidden',
  conflict: 'errors.conflict',
  failed: 'errors.saveFailed',
} as const satisfies Record<string, ParseKeys<'exchange-rate'>>;

export type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says under "Save": no right to change the rate for a 403 (AC44), saved elsewhere for a 409, and
 * check the network then try again for anything else. A 401 says nothing, as the admin goes to sign in again, and a
 * refusal of the rate itself is the error of the field.
 */
export function saveErrorKey(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isVndPerUsdRefused(error)) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isExchangeRateConflict(error)) return SAVE_ERROR.conflict;
  return SAVE_ERROR.failed;
}

/** The example of the preview in the language of the admin, or null when the web would show VND only. */
export interface UsdPreview {
  vnd: string;
  usd: string;
}

/** The preview of the text of the field: the example price and its dollar price at the rate typed. */
export function usdPreview(input: VndPerUsdInput, locale: Locale): UsdPreview | null {
  if (input.status !== 'valid') return null;
  const usd = usdFromVnd(PREVIEW_VND, input.value);
  if (usd === null) return null;
  return { vnd: formatVnd(PREVIEW_VND, locale), usd: formatApproxUsd(usd, locale) };
}

/** The rate of a valid field, null for an empty one. */
function rateOf(input: VndPerUsdInput): number | null {
  return input.status === 'valid' ? input.value : null;
}

export function useExchangeRateForm() {
  const { locale } = useLocale();
  const rate = useExchangeRate();
  const save = useSaveExchangeRate();
  const { savedAt, markSaved, clear } = useSaveStatus();
  // What the owner typed, or null while the field shows the rate in use.
  const [draft, setDraft] = useState<string | null>(null);
  // The text of the field when it last lost focus, or null as for draft: the preview read aloud follows it, so a
  // screen reader does not read the preview at each key.
  const [settled, setSettled] = useState<string | null>(null);
  // Whether the error of the field shows: once the field loses focus or Save is pressed with text that is no rate.
  const [checked, setChecked] = useState(false);

  const inUse = rate.data?.vndPerUsd ?? null;
  const inUseText = inUse === null ? '' : formatVndPerUsd(inUse, locale);
  const text = draft ?? inUseText;
  const input = readVndPerUsd(text);
  const unchanged = input.status !== 'invalid' && rateOf(input) === inUse;
  const canSave = rate.data !== undefined && !unchanged && !save.isPending;
  const refusedByApi = save.isError && isVndPerUsdRefused(save.error);
  const invalid = (checked && input.status === 'invalid') || refusedByApi;

  // The save status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  function change(next: string) {
    setDraft(next);
    // The message of the last failed save, or of the api about the rate, is about text that is gone.
    if (save.isError) save.reset();
  }

  /**
   * The field lost focus: write the digit groups of a rate, and show the error of text that is no rate, unless a pointer
   * pressed on Save took the focus (`check` false). There the error would push Save down under the pointer before the
   * click lands, and Save shows it anyway.
   */
  function settle(check: boolean) {
    if (input.status === 'invalid') {
      if (check) setChecked(true);
      setSettled(text);
      return;
    }
    const written = input.status === 'valid' ? formatVndPerUsd(input.value, locale) : '';
    setDraft(written);
    setSettled(written);
  }

  /** Saves the rate typed; false when the text is no rate, so the form puts the focus back in the field. */
  function submit(): boolean {
    if (input.status === 'invalid') {
      setChecked(true);
      return false;
    }
    if (!canSave || rate.data === undefined) return true;
    save.mutate(
      { vndPerUsd: rateOf(input), version: rate.data.version },
      {
        onSuccess: ({ updatedAt }) => {
          markSaved(updatedAt);
          setDraft(null);
          setSettled(null);
          setChecked(false);
        },
        onError: (error) => {
          // Signed out, or the session ended: sign in again, then the admin comes back to this page.
          if (isApiError(error) && error.status === HTTP_UNAUTHORIZED)
            getApiAuth().onUnauthorized();
        },
      },
    );
    return true;
  }

  return {
    isLoading: rate.isPending,
    loadFailed: rate.isError,
    reload: () => void rate.refetch(),
    isReady: rate.data !== undefined,
    text,
    change,
    settle,
    invalid,
    preview: usdPreview(input, locale),
    spokenPreview: usdPreview(readVndPerUsd(settled ?? inUseText), locale),
    canSave,
    isSaving: save.isPending,
    submit,
    saveErrorKey: save.isError ? saveErrorKey(save.error) : null,
    savedAt,
    locale,
  };
}
