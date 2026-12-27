import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { type ParseKeys } from 'i18next';

import { useUnsavedGuard } from '@/components/form/use-unsaved-guard';
import { validationErrorsOf } from '@/features/places/api/places';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import { type AdminBrand, isBrandConflict, useBrand, useSaveBrand } from '../api/brand';
import {
  type BrandField,
  type BrandFieldError,
  brandFieldErrorsOf,
  brandFormOf,
  type BrandFormValues,
  brandInputOf,
  isBrandChanged,
  validateBrand,
} from '../model/brand-rules';

// The logic of the Brand page (ADM-SET04): the load of the brand, then the name and the email against the saved ones,
// their errors and the summary, the save with what a failed one says, and the way back to what is saved. The components
// only lay it out; the rules are in model/brand-rules.ts.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** The message of a failed save (ADM-SET04.6), as a key of the brand namespace. */
const SAVE_ERROR = {
  forbidden: 'saveErrors.forbidden',
  conflict: 'saveErrors.conflict',
  failed: 'saveErrors.failed',
} as const satisfies Record<string, ParseKeys<'brand'>>;

type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says: no right for a 403 (AC30), saved elsewhere for a 409 (NFR7), and check the network for
 * anything else. A 401 says nothing, as the admin goes to sign in again, and neither does a 400 VALIDATION_FAILED, whose
 * errors go to their fields.
 */
function saveErrorKeyOf(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isBrandConflict(error)) return SAVE_ERROR.conflict;
  if (validationErrorsOf(error) !== null) return null;
  return SAVE_ERROR.failed;
}

/** The load of the page: the brand the form opens on, and what a failed load does (ADM-SET04.1). */
export function useBrandLoad() {
  const query = useBrand();
  const { clear } = useSaveStatus();
  const status = isApiError(query.error) ? query.error.status : undefined;

  // The save status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  // Signed out, or the session ended, while the page loads: sign in again, then the admin comes back here.
  useEffect(() => {
    if (status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
  }, [status]);

  return {
    saved: query.data,
    isLoading: query.isPending,
    loadFailed: query.isLoadingError && status !== HTTP_UNAUTHORIZED,
    forbidden: status === HTTP_FORBIDDEN,
    retry: () => void query.refetch(),
  };
}

export function useBrandForm(initial: AdminBrand) {
  const save = useSaveBrand();
  // What the api holds, as far as the form knows: a save goes with its version, and "Hủy thay đổi" comes back to it.
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState<BrandFormValues>(() => brandFormOf(initial));
  const { savedAt, markSaved } = useSaveStatus();
  const baseId = useId();
  const [errors, setErrors] = useState<BrandFieldError[]>([]);
  // After a save that failed its checks, every change checks the form again, so an error leaves once it is fixed.
  const [checking, setChecking] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);

  // A save that could not go: the focus goes to the error summary, once it is in the page.
  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  const unsaved = isBrandChanged(values, saved);
  const guard = useUnsavedGuard(unsaved);

  function setText(field: BrandField, text: string) {
    const next = { ...values, [field]: text };
    setValues(next);
    if (checking) setErrors(validateBrand(next));
  }

  function showErrors(found: BrandFieldError[]) {
    setErrors(found);
    setChecking(true);
    setSummaryFocus((count) => count + 1);
  }

  function clearErrors() {
    setErrors([]);
    setChecking(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const found = validateBrand(values);
    if (found.length > 0) {
      save.reset();
      showErrors(found);
      return;
    }
    clearErrors();
    save.mutate(brandInputOf(values, saved.version), {
      onSuccess: (brand) => {
        if (brand.savedAt !== null) markSaved(brand.savedAt);
        setSaved(brand);
        // The api trims the texts. What was typed while the save ran stays, as a change not saved yet.
        setValues((current) => (current === values ? brandFormOf(brand) : current));
      },
      onError: (error) => {
        // Signed out, or the session ended: sign in again, then the admin comes back to this page.
        if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
        const refused = validationErrorsOf(error);
        if (refused !== null) showErrors(brandFieldErrorsOf(refused));
      },
    });
  }

  /** "Hủy thay đổi": the saved brand back in the form, and no message about what was there. */
  function discard() {
    setValues(brandFormOf(saved));
    clearErrors();
    save.reset();
  }

  /** The id of a field; its hint is `<id>-hint` and its error `<id>-error`. */
  function idOf(field: BrandField): string {
    return `${baseId}-${field}`;
  }

  return {
    values,
    setText,
    /** The name of the preview: the one typed, or the one in use while the field is empty, which the web then keeps. */
    previewName: values.brandName.trim() || saved.brandName,
    unsaved,
    guard,
    errors,
    errorAt: (field: BrandField) => errors.find((error) => error.field === field)?.error,
    idOf,
    goToField: ({ field }: BrandFieldError) => {
      if (field !== null) document.getElementById(idOf(field))?.focus();
    },
    summaryRef,
    submit,
    discard,
    isSaving: save.isPending,
    saveErrorKey: save.isError ? saveErrorKeyOf(save.error) : null,
    savedAt,
  };
}
