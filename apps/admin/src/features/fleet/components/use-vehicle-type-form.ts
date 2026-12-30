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

import {
  type AdminVehicleType,
  type Amenity,
  isVehicleTypeConflict,
  useSaveVehicleType,
} from '../api/vehicle-types';
import {
  type BagField,
  hasChanges,
  IMAGE_FIELD,
  IMAGE_FIELD_ERROR,
  validateVehicleType,
  type VehicleTypeField,
  type VehicleTypeFieldError,
  vehicleTypeFieldErrorsOf,
  vehicleTypeFormOf,
  type VehicleTypeFormValues,
  vehicleTypeInputOf,
  withAmenity,
} from '../model/vehicle-type-rules';

// The logic of the form of a vehicle type (ADM-FLT02.2–.6): the values against the saved ones, the photo, the language in
// view, the errors and their summary, the save of the whole form with what a failed one says, and the way back to what
// is saved. The components only lay it out; the rules are in model/vehicle-type-rules.ts.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const FIRST_TAB: ContentLocale = 'en';

/** The message of a failed save (ADM-FLT02.6), as a key of the fleet namespace. */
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
  if (isVehicleTypeConflict(error)) return SAVE_ERROR.conflict;
  if (validationErrorsOf(error) !== null) return null;
  return SAVE_ERROR.failed;
}

export function useVehicleTypeForm(initial: AdminVehicleType) {
  const save = useSaveVehicleType(initial.code);
  // What the api holds, as far as the form knows: a save goes with its version, and "Hủy thay đổi" comes back to it.
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState<VehicleTypeFormValues>(() => vehicleTypeFormOf(initial));
  // The photo uploads the moment it is chosen; the save only sends its id. A refused file leaves the photo in use, and
  // keeps the form from being saved until another is chosen, this one is removed or the changes are dropped (AC13).
  const image = useImageUpload(initial.image, { keepsImage: true });
  const { savedAt, markSaved } = useSaveStatus();
  const baseId = useId();
  const [tab, setTab] = useState<ContentLocale>(FIRST_TAB);
  const [errors, setErrors] = useState<VehicleTypeFieldError[]>([]);
  // After a save that failed its checks, every change checks the form again, so an error leaves once it is fixed.
  const [checking, setChecking] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);

  // A save that could not go: the focus goes to the error summary, once it is in the page.
  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  const unsaved =
    hasChanges(values, vehicleTypeFormOf(saved)) ||
    image.isUploading ||
    image.error !== null ||
    image.imageId !== (saved.image?.id ?? null);
  const guard = useUnsavedGuard(unsaved);

  function change(next: VehicleTypeFormValues) {
    setValues(next);
    if (checking) setErrors(validateVehicleType(next));
  }

  function setModel(locale: ContentLocale, text: string) {
    change({ ...values, models: { ...values.models, [locale]: text } });
  }

  function setBags(field: BagField, text: string) {
    change({ ...values, [field]: text });
  }

  function setAmenity(amenity: Amenity, isOn: boolean) {
    change({ ...values, amenities: withAmenity(values.amenities, amenity, isOn) });
  }

  function showErrors(found: VehicleTypeFieldError[]) {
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
    const found = validateVehicleType(values);
    if (found.length > 0 || image.error !== null) {
      save.reset();
      showErrors(found);
      return;
    }
    clearErrors();
    save.mutate(vehicleTypeInputOf(values, image.imageId, saved.version), {
      onSuccess: (vehicleType) => {
        if (vehicleType.savedAt !== null) markSaved(vehicleType.savedAt);
        setSaved(vehicleType);
        // The api trims the models. What was typed while the save ran stays, as a change not saved yet; so does a photo
        // chosen meanwhile, and the one just saved already has the id of the saved vehicle type.
        setValues((current) => (current === values ? vehicleTypeFormOf(vehicleType) : current));
      },
      onError: (error) => {
        // Signed out, or the session ended: sign in again, then the admin comes back to this page.
        if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
        const refused = validationErrorsOf(error);
        if (refused === null) return;
        const refusals = vehicleTypeFieldErrorsOf(refused);
        // The api no longer has the photo, as one left unsaved for 24 hours: the field asks to choose it again.
        if (refusals.some(({ field }) => field === IMAGE_FIELD)) image.reject(IMAGE_ERROR.gone);
        showErrors(refusals.filter(({ field }) => field !== IMAGE_FIELD));
      },
    });
  }

  /** "Hủy thay đổi": the saved vehicle type back in the form, and no message about what was there. */
  function discard() {
    setValues(vehicleTypeFormOf(saved));
    image.reset(saved.image);
    clearErrors();
    save.reset();
  }

  /** The id of a field; its hint is `<id>-hint` and its error `<id>-error`. */
  function idOf(field: VehicleTypeField): string {
    return `${baseId}-${field.replaceAll('.', '-')}`;
  }

  /** From a link of the error summary: the tab of the field, then the focus on it. */
  function goToField({ field, locale }: VehicleTypeFieldError) {
    if (field === null) return;
    if (locale !== null) flushSync(() => setTab(locale));
    document.getElementById(idOf(field))?.focus();
  }

  return {
    values,
    setModel,
    setBags,
    setAmenity,
    unsaved,
    guard,
    tab,
    selectTab: setTab,
    // The photo is the first card of the form; its error stays in the summary until the field is right again.
    errors: checking && image.error !== null ? [IMAGE_FIELD_ERROR, ...errors] : errors,
    errorAt: (field: VehicleTypeField) => errors.find((error) => error.field === field),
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

export type VehicleTypeFormModel = ReturnType<typeof useVehicleTypeForm>;
