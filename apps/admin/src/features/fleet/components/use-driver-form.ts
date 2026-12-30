import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { type ParseKeys } from 'i18next';
import { flushSync } from 'react-dom';

import { useUnsavedGuard } from '@/components/form/use-unsaved-guard';
import { type ContentLocale } from '@/config/content-locales';
import { paths } from '@/config/paths';
import { useImageUpload } from '@/features/images/components/use-image-upload';
import { IMAGE_ERROR } from '@/features/images/model/image-file-rules';
import { validationErrorsOf } from '@/features/places/api/places';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import { type AdminDriver, isDriverConflict, useSaveDriver } from '../api/drivers';
import {
  type DriverField,
  type DriverFieldError,
  driverFieldErrorsOf,
  driverFormOf,
  type DriverFormValues,
  driverInputOf,
  type DriverTextPart,
  EMPTY_DRIVER_FORM,
  hasChanges,
  lastDrivingYear,
  oneLine,
  PHOTO_FIELD,
  PHOTO_REFUSED,
  textOnly,
  validateDriver,
  withLanguage,
} from '../model/driver-rules';
import { DRIVER_PHOTO_SOURCE } from './driver-photo-source';

// The logic of the form of a driver (ADM-FLT04): the values against the saved ones, the photo, the consent that the web
// needs, the language in view, the errors and their summary, the save of the whole form with what a failed one says,
// and the way back to what is saved. The components only lay it out; the rules are in model/driver-rules.ts.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const FIRST_TAB: ContentLocale = 'en';

/** The message of a failed save (ADM-FLT04.12), as a key of the fleet namespace. */
const SAVE_ERROR = {
  forbidden: 'saveErrors.forbidden',
  conflict: 'saveErrors.conflict',
  failed: 'saveErrors.failed',
} as const satisfies Record<string, ParseKeys<'fleet'>>;

type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says: no right for a 403 (AC20), saved elsewhere for a 409 (NFR7), and check the network for
 * anything else. A 401 says nothing, as the admin goes to sign in again, and neither does a 400 VALIDATION_FAILED, whose
 * errors go to their fields.
 */
function saveErrorKeyOf(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isDriverConflict(error)) return SAVE_ERROR.conflict;
  if (validationErrorsOf(error) !== null) return null;
  return SAVE_ERROR.failed;
}

function savedValuesOf(saved: AdminDriver | null): DriverFormValues {
  return saved === null ? EMPTY_DRIVER_FORM : driverFormOf(saved);
}

/** @param initial the driver the form opens on, or null for a new one. */
export function useDriverForm(initial: AdminDriver | null, onCreated: (driverId: string) => void) {
  const save = useSaveDriver();
  // What the api holds, as far as the form knows: a save goes with its version, and "Hủy thay đổi" comes back to it. The
  // first save of a new driver puts it here, so the next one saves the same driver.
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState<DriverFormValues>(() => savedValuesOf(initial));
  // The photo uploads the moment it is chosen; the save only sends its id. A refused file leaves the photo in use, and
  // keeps the form from being saved until another is chosen, this one is removed or the changes are dropped (AC16).
  const image = useImageUpload(initial?.photo ?? null, {
    keepsImage: true,
    source: DRIVER_PHOTO_SOURCE,
  });
  const { savedAt, markSaved } = useSaveStatus();
  const baseId = useId();
  const [lastYear] = useState(() => lastDrivingYear());
  const [tab, setTab] = useState<ContentLocale>(FIRST_TAB);
  // After a save that failed its checks, the errors are those of the form as it is now, so each leaves once its field is
  // right; the ones only the api found leave with the next change.
  const [checking, setChecking] = useState(false);
  const [refusals, setRefusals] = useState<DriverFieldError[]>([]);
  /** The switch went off by itself, as the driver took the consent back. */
  const [hiddenWithoutConsent, setHiddenWithoutConsent] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);

  // A save that could not go: the focus goes to the error summary, once it is in the page.
  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  const photoId = image.imageId;
  const unsaved =
    hasChanges(values, savedValuesOf(saved)) ||
    image.isUploading ||
    image.error !== null ||
    photoId !== (saved?.photo?.id ?? null);
  const guard = useUnsavedGuard(
    unsaved,
    saved === null ? undefined : paths.fleetDriver.getHref(saved.id),
  );

  /** What is wrong with the form now; a photo whose file was refused says that alone. */
  function check(): DriverFieldError[] {
    const found = validateDriver(values, {
      hasPhoto: photoId !== null || image.isUploading,
      lastYear,
    });
    return image.error === null
      ? found
      : [PHOTO_REFUSED, ...found.filter(({ field }) => field !== PHOTO_FIELD)];
  }

  const errors = checking ? [...check(), ...refusals] : [];

  /** Changes some values, from those the form has by then: two events can come before it draws again. */
  function change(next: (current: DriverFormValues) => Partial<DriverFormValues>) {
    setValues((current) => ({ ...current, ...next(current) }));
    setRefusals([]);
  }

  function setText(locale: ContentLocale, part: DriverTextPart, text: string) {
    const clean = part === 'highlight' ? oneLine(text) : textOnly(text);
    change(({ translations }) => ({
      translations: { ...translations, [locale]: { ...translations[locale], [part]: clean } },
    }));
  }

  /** ADM-FLT04.7: the web cannot show a driver who no longer agrees, so the switch goes off with the consent. */
  function setConsent(hasConsent: boolean) {
    change(({ isVisible }) => ({ hasConsent, isVisible: isVisible && hasConsent }));
    setHiddenWithoutConsent(!hasConsent && values.isVisible);
  }

  function setVisible(isVisible: boolean) {
    change(() => ({ isVisible }));
    setHiddenWithoutConsent(false);
  }

  function showErrors(found: DriverFieldError[]) {
    setRefusals(found);
    setChecking(true);
    setSummaryFocus((count) => count + 1);
  }

  function clearMessages() {
    setRefusals([]);
    setChecking(false);
    setHiddenWithoutConsent(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending || image.isUploading) return;
    if (check().length > 0) {
      save.reset();
      showErrors([]);
      return;
    }
    clearMessages();
    save.mutate(
      {
        saved: saved === null ? null : { id: saved.id, version: saved.version },
        input: driverInputOf(values, photoId),
      },
      {
        onSuccess: (driver) => {
          markSaved(driver.savedAt);
          setSaved(driver);
          // The api trims the texts. What was typed while the save ran stays, as a change not saved yet; so does a photo
          // chosen meanwhile, and the one just saved already has the id of the saved driver.
          setValues((current) => (current === values ? driverFormOf(driver) : current));
          if (saved === null) onCreated(driver.id);
        },
        onError: (error) => {
          // Signed out, or the session ended: sign in again, then the admin comes back to this page.
          if (isApiError(error) && error.status === HTTP_UNAUTHORIZED)
            getApiAuth().onUnauthorized();
          const refused = validationErrorsOf(error);
          if (refused === null) return;
          const found = driverFieldErrorsOf(refused);
          // The api no longer has the photo, as one left unsaved for 24 hours: the field asks to choose it again.
          if (found.includes(PHOTO_REFUSED)) image.reject(IMAGE_ERROR.gone);
          showErrors(found.filter((one) => one !== PHOTO_REFUSED));
        },
      },
    );
  }

  /** "Hủy thay đổi": the saved driver back in the form, and no message about what was there. */
  function discard() {
    setValues(savedValuesOf(saved));
    image.reset(saved?.photo ?? null);
    clearMessages();
    save.reset();
  }

  /** The id of a field; its hint is `<id>-hint` and its error `<id>-error`. */
  function idOf(field: DriverField): string {
    return `${baseId}-${field.replaceAll('.', '-')}`;
  }

  /** From a link of the error summary: the tab of the field, then the focus on it. */
  function goToField({ field, locale }: DriverFieldError) {
    if (field === null) return;
    if (locale !== null) flushSync(() => setTab(locale));
    document.getElementById(idOf(field))?.focus();
  }

  return {
    saved,
    values,
    setFirstName: (text: string) => change(() => ({ firstName: oneLine(text) })),
    setDrivingSince: (text: string) => change(() => ({ drivingSince: text })),
    setHomePlace: (homePlace: DriverFormValues['homePlace']) => change(() => ({ homePlace })),
    setLanguage: (locale: ContentLocale, isOn: boolean) =>
      change(({ languages }) => ({ languages: withLanguage(languages, locale, isOn) })),
    setConsent,
    setVisible,
    setText,
    hiddenWithoutConsent,
    lastYear,
    unsaved,
    guard,
    tab,
    selectTab: setTab,
    errors,
    errorAt: (field: DriverField) => errors.find((error) => error.field === field),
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

export type DriverFormModel = ReturnType<typeof useDriverForm>;
