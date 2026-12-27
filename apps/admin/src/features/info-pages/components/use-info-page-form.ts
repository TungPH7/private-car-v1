import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { type ParseKeys } from 'i18next';
import { flushSync } from 'react-dom';

import { useUnsavedGuard } from '@/components/form/use-unsaved-guard';
import { type ContentLocale } from '@/config/content-locales';
import { useImageUpload } from '@/features/images/components/use-image-upload';
import { IMAGE_ERROR } from '@/features/images/model/image-file-rules';
import { validationErrorsOf } from '@/features/places/api/places';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import { type AdminInfoPage, isInfoPageConflict, useSaveInfoPage } from '../api/info-pages';
import {
  changedLocales,
  IMAGE_FIELD,
  IMAGE_FIELD_ERROR,
  type InfoPageField,
  type InfoPageFieldError,
  infoPageFieldErrorsOf,
  infoPageFormOf,
  type InfoPageFormValues,
  infoPageInputOf,
  type InfoPagePart,
  validateInfoPage,
} from '../model/info-page-rules';
import { MARKDOWN_MODE, type MarkdownMode } from './use-markdown-field';

// The logic of the form of an information page (ADM-INFO02.2–.9): the texts of the 6 languages against the saved ones,
// the image, the tab and the mode in view, the errors and their summary, the save of the whole page with what a failed
// one says, and the way back to what is saved. The components only lay it out; the rules are in
// model/info-page-rules.ts.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const FIRST_TAB: ContentLocale = 'en';

/** The message of a failed save (ADM-INFO02.9), as a key of the info-pages namespace. */
const SAVE_ERROR = {
  forbidden: 'saveErrors.forbidden',
  conflict: 'saveErrors.conflict',
  failed: 'saveErrors.failed',
} as const satisfies Record<string, ParseKeys<'info-pages'>>;

type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says: no right for a 403 (AC30), saved elsewhere for a 409 (NFR7), and check the network for
 * anything else. A 401 says nothing, as the admin goes to sign in again, and neither does a 400 VALIDATION_FAILED, whose
 * errors go to their fields.
 */
function saveErrorKeyOf(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isInfoPageConflict(error)) return SAVE_ERROR.conflict;
  if (validationErrorsOf(error) !== null) return null;
  return SAVE_ERROR.failed;
}

export function useInfoPageForm(initial: AdminInfoPage) {
  const save = useSaveInfoPage(initial.page);
  // What the api holds, as far as the form knows: a save goes with its version, and "Hủy thay đổi" comes back to it.
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState<InfoPageFormValues>(() => infoPageFormOf(initial));
  // The image uploads the moment it is chosen; the save only sends its id.
  const image = useImageUpload(initial.image);
  const { savedAt, markSaved } = useSaveStatus();
  const baseId = useId();
  const [tab, setTab] = useState<ContentLocale>(FIRST_TAB);
  const [mode, setMode] = useState<MarkdownMode>(MARKDOWN_MODE.write);
  const [errors, setErrors] = useState<InfoPageFieldError[]>([]);
  // After a save that failed its checks, every change checks the form again, so an error leaves once it is fixed.
  const [checking, setChecking] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);

  // A save that could not go: the focus goes to the error summary, once it is in the page.
  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  const changed = changedLocales(values, infoPageFormOf(saved));
  const unsaved =
    changed.length > 0 ||
    image.isUploading ||
    image.error !== null ||
    image.imageId !== (saved.image?.id ?? null);
  const guard = useUnsavedGuard(unsaved);

  function setText(locale: ContentLocale, part: InfoPagePart, text: string) {
    const next = { ...values, [locale]: { ...values[locale], [part]: text } };
    setValues(next);
    if (checking) setErrors(validateInfoPage(next));
  }

  function showErrors(found: InfoPageFieldError[]) {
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
    if (save.isPending || image.isUploading) return;
    const found = validateInfoPage(values);
    // A refused image keeps the page from being saved until another is chosen or it is removed.
    if (found.length > 0 || image.error !== null) {
      save.reset();
      showErrors(found);
      return;
    }
    clearErrors();
    save.mutate(infoPageInputOf(values, image.imageId, saved.version), {
      onSuccess: (page) => {
        markSaved(page.contentUpdatedAt);
        setSaved(page);
        // The api trims the texts. What was typed while the save ran stays, as a change not saved yet; so does an image
        // chosen meanwhile, and the one just saved already has the id of the saved page.
        setValues((current) => (current === values ? infoPageFormOf(page) : current));
      },
      onError: (error) => {
        // Signed out, or the session ended: sign in again, then the admin comes back to this page.
        if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
        const refused = validationErrorsOf(error);
        if (refused === null) return;
        const refusals = infoPageFieldErrorsOf(refused);
        // The api no longer has the image, as one left unsaved for 24 hours: the field asks to choose it again.
        if (refusals.some(({ field }) => field === IMAGE_FIELD)) image.reject(IMAGE_ERROR.gone);
        showErrors(refusals.filter(({ field }) => field !== IMAGE_FIELD));
      },
    });
  }

  /** "Hủy thay đổi": the saved page back in the form, and no message about what was there. */
  function discard() {
    setValues(infoPageFormOf(saved));
    image.reset(saved.image);
    clearErrors();
    save.reset();
  }

  /** The id of a field; its hint is `<id>-hint` and its error `<id>-error`. */
  function idOf(field: InfoPageField): string {
    return `${baseId}-${field.replaceAll('.', '-')}`;
  }

  /** From a link of the error summary: the tab of the field, out of the preview, then the focus on it. */
  function goToField({ field, locale }: InfoPageFieldError) {
    if (field === null) return;
    flushSync(() => {
      if (locale !== null) setTab(locale);
      setMode(MARKDOWN_MODE.write);
    });
    document.getElementById(idOf(field))?.focus();
  }

  return {
    saved,
    values,
    setText,
    changed,
    unsaved,
    guard,
    tab,
    selectTab: setTab,
    mode,
    setMode,
    // The image is after the texts, as in the page; its error stays in the summary until the field is right again.
    errors: checking && image.error !== null ? [...errors, IMAGE_FIELD_ERROR] : errors,
    errorAt: (field: InfoPageField) => errors.find((error) => error.field === field),
    localeHasErrors: (locale: ContentLocale) => errors.some((error) => error.locale === locale),
    idOf,
    goToField,
    summaryRef,
    image,
    submit,
    discard,
    isSaving: save.isPending,
    saveErrorKey: save.isError ? saveErrorKeyOf(save.error) : null,
    savedAt,
  };
}

export type InfoPageFormModel = ReturnType<typeof useInfoPageForm>;
