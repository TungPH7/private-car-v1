import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { type ParseKeys } from 'i18next';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router';

import { type ContentLocale } from '@/config/content-locales';
import { paths } from '@/config/paths';
import { useImageUpload } from '@/features/images/components/use-image-upload';
import { IMAGE_ERROR } from '@/features/images/model/image-file-rules';
import {
  type AdminPlace,
  adminPlaceQueryOptions,
  isPlaceConflict,
  type PickupItem,
  useSavePlace,
  validationErrorsOf,
} from '@/features/places/api/places';
import {
  emptyPlaceForm,
  IMAGE_FIELD,
  IMAGE_FIELD_ERROR,
  type PlaceErrorCode,
  type PlaceField,
  type PlaceFieldError,
  type PlaceFormValues,
  placeFieldErrorsOf,
  placeFormOf,
  placeInputOf,
  validatePlaceForm,
} from '@/features/places/model/place-form-rules';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

// The logic of the place form (ADM-ROUT04.5–.16): the values of the 6 languages, the airport switch, the tab in view,
// the image field (.8), the errors of the fields and their summary, and the save with what a failed one says. place-form.tsx only lays it out;
// the rules themselves are in model/place-form-rules.ts.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const FIRST_TAB: ContentLocale = 'en';

/** The message of a failed save (ADM-ROUT04.16), as a key of the places namespace. */
export const SAVE_ERROR = {
  forbidden: 'saveErrors.forbidden',
  conflict: 'saveErrors.conflict',
  failed: 'saveErrors.failed',
} as const satisfies Record<string, ParseKeys<'places'>>;

export type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says: no right for a 403 (AC44), saved elsewhere for a 409 (NFR10), and check the network then try
 * again for anything else. A 401 says nothing, as the admin goes to sign in again, and neither does a 400
 * VALIDATION_FAILED, whose errors go under their fields.
 */
export function saveErrorKey(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isPlaceConflict(error)) return SAVE_ERROR.conflict;
  if (validationErrorsOf(error) !== null) return null;
  return SAVE_ERROR.failed;
}

/** A text field of one language: the name, the short description, or an item of the airport pickup. */
export type TextPart = 'name' | 'description' | PickupItem;

export function fieldOf(locale: ContentLocale, part: TextPart): PlaceField {
  if (part === 'name' || part === 'description') return `translations.${locale}.${part}`;
  return `translations.${locale}.airportPickup.${part}`;
}

/** `values` with the text of `part` in `locale` set to `text`. */
export function withText(
  values: PlaceFormValues,
  locale: ContentLocale,
  part: TextPart,
  text: string,
): PlaceFormValues {
  const translation = values.translations[locale];
  const next =
    part === 'name' || part === 'description'
      ? { ...translation, [part]: text }
      : { ...translation, airportPickup: { ...translation.airportPickup, [part]: text } };
  return { ...values, translations: { ...values.translations, [locale]: next } };
}

export function usePlaceForm(place: AdminPlace | null) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const save = useSavePlace();
  // The image uploads the moment it is chosen; the save only sends its id (section "Ảnh" of the plan).
  const image = useImageUpload(place?.image ?? null);
  const { savedAt, markSaved } = useSaveStatus();
  const baseId = useId();
  const [values, setValues] = useState<PlaceFormValues>(() =>
    place ? placeFormOf(place) : emptyPlaceForm(),
  );
  const [tab, setTab] = useState<ContentLocale>(FIRST_TAB);
  const [errors, setErrors] = useState<PlaceFieldError[]>([]);
  // After a save that failed its checks, every change checks the form again, so an error leaves once it is fixed.
  const [checking, setChecking] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);

  // A save that could not go: the focus goes to the error summary (ADM-ROUT02.5), once it is in the page.
  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  function update(next: PlaceFormValues) {
    setValues(next);
    if (checking) setErrors(validatePlaceForm(next));
  }

  function showErrors(found: PlaceFieldError[]) {
    setErrors(found);
    setChecking(true);
    setSummaryFocus((count) => count + 1);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Save is held while the image uploads (ADM-ROUT04.8).
    if (save.isPending || image.isUploading) return;
    const found = validatePlaceForm(values);
    // A refused image keeps the place from being saved until another is chosen or it is removed (AC41).
    if (found.length > 0 || image.error !== null) {
      save.reset();
      showErrors(found);
      return;
    }
    setErrors([]);
    save.mutate(
      {
        placeId: place?.id ?? null,
        input: placeInputOf(values, image.imageId),
        version: place?.version ?? 0,
      },
      {
        onSuccess: (saved) => {
          markSaved(saved.updatedAt);
          // A new place moves to its own URL, where the form opens on it (ADM-ROUT04.2).
          if (place === null) void navigate(paths.place.getHref(saved.id), { replace: true });
          else {
            setValues(placeFormOf(saved));
            image.reset(saved.image);
          }
        },
        onError: (error) => {
          // Signed out, or the session ended: sign in again, then the admin comes back to this page.
          if (isApiError(error) && error.status === HTTP_UNAUTHORIZED)
            getApiAuth().onUnauthorized();
          const fieldErrors = validationErrorsOf(error);
          if (fieldErrors) {
            const found = placeFieldErrorsOf(fieldErrors);
            // The api no longer has the image, as one left unsaved for 24 hours: the field asks to choose it again.
            if (found.some((entry) => entry.field === IMAGE_FIELD)) image.reject(IMAGE_ERROR.gone);
            showErrors(found.filter((entry) => entry.field !== IMAGE_FIELD));
          }
        },
      },
    );
  }

  /** After a 409: the place as it is saved now, in place of what the form holds. */
  async function reload() {
    if (place === null) return;
    const fresh = await queryClient.fetchQuery({
      ...adminPlaceQueryOptions(place.id),
      staleTime: 0,
    });
    save.reset();
    setErrors([]);
    setChecking(false);
    setValues(placeFormOf(fresh));
    image.reset(fresh.image);
  }

  /** The id of the field of `part` in `locale`, and of its error message. */
  function idOf(field: PlaceField): string {
    return `${baseId}-${field.replaceAll('.', '-')}`;
  }

  /** From a link of the error summary: the tab of the field, then the focus on it. */
  function goToField(error: PlaceFieldError) {
    if (error.field === IMAGE_FIELD) {
      document.getElementById(idOf(IMAGE_FIELD))?.focus();
      return;
    }
    if (error.field === null || error.locale === null) return;
    const { locale } = error;
    flushSync(() => setTab(locale));
    document.getElementById(idOf(error.field))?.focus();
  }

  const errorOf = (field: PlaceField): PlaceErrorCode | undefined =>
    errors.find((error) => error.field === field)?.error;

  return {
    values,
    setText: (locale: ContentLocale, part: TextPart, text: string) =>
      update(withText(values, locale, part, text)),
    setAirport: (isAirport: boolean) => update({ ...values, isAirport }),
    // ADM-ROUT04.7: the routes from an airport in use lose its pickup once it is saved as no airport.
    airportOffWarning:
      place !== null && place.isAirport && place.usedByRoutes.length > 0 && !values.isAirport,
    tab,
    selectTab: setTab,
    // The image comes first, as in the form; its error stays in the summary until the field is right again.
    errors: checking && image.error !== null ? [IMAGE_FIELD_ERROR, ...errors] : errors,
    errorOf,
    localeHasErrors: (locale: ContentLocale) => errors.some((error) => error.locale === locale),
    idOf,
    goToField,
    summaryRef,
    submit,
    isSaving: save.isPending,
    /** Save does nothing while the place saves or its image uploads. */
    isSaveHeld: save.isPending || image.isUploading,
    image,
    saveErrorKey: save.isError ? saveErrorKey(save.error) : null,
    reload,
    savedAt,
  };
}
