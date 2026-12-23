import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { type ParseKeys } from 'i18next';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router';

import { type ContentLocale } from '@/config/content-locales';
import { paths } from '@/config/paths';
import { useImageUpload } from '@/features/images/components/use-image-upload';
import { IMAGE_ERROR } from '@/features/images/model/image-file-rules';
import { validationErrorsOf } from '@/features/places/api/places';
import { type TranslationStatus, type VehicleType } from '@/features/routes/api/routes';
import { movedStops } from '@/features/routes/components/use-route-form';
import {
  COVER_IMAGE_FIELD,
  formatWholeNumber,
  readPrice,
  type RouteTranslationValues,
  slugChanged,
  slugTakenError,
  type TranslationPart,
} from '@/features/routes/model/route-form-schema';
import {
  type AdminTour,
  adminTourQueryOptions,
  isTourConflict,
  ITINERARY_KIND,
  tourSlugTakenOf,
  useSaveTour,
} from '@/features/tours/api/tours';
import {
  emptyTourForm,
  formatTime,
  type ItineraryRow,
  itineraryRowOf,
  TOUR_LIMITS,
  type TourErrorCode,
  type TourField,
  type TourFieldError,
  tourFieldErrorsOf,
  type TourFormValues,
  tourFormOf,
  tourInputOf,
  validateTourForm,
  withTourCoverError,
} from '@/features/tours/model/tour-form-schema';
import { MOVE, type Move } from '@/hooks/use-ordered-list';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useLocale } from '@/lib/i18n/use-locale';
import { useSaveStatus } from '@/stores/ui/use-save-status';

// The logic of the tour form (ADM-TRIP02.5–.25), as that of a route (use-route-form.ts): the values of the general card,
// the cover, the itinerary and the 6 languages, all in one state, so a tab out of view keeps its text and a save always
// sends the 6 translations; the tab in view; the errors of the fields and their summary; and the save with what a failed
// one says. The components only lay it out; the rules themselves are in model/tour-form-schema.ts.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const FIRST_TAB: ContentLocale = 'en';

/** The message of a failed save (ADM-TRIP02.25), as a key of the tours namespace. */
export const SAVE_ERROR = {
  forbidden: 'saveErrors.forbidden',
  conflict: 'saveErrors.conflict',
  failed: 'saveErrors.failed',
} as const satisfies Record<string, ParseKeys<'tours'>>;

export type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says under Save: no right for a 403 (AC18), saved elsewhere for a 409 OPTIMISTIC_LOCK_CONFLICT
 * (NFR9), and check the network then try again for anything else. A 401 says nothing, as the admin goes to sign in
 * again, and neither does a 400 VALIDATION_FAILED or a 409 TOUR_SLUG_TAKEN, whose errors go under their fields.
 */
function saveErrorKey(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isTourConflict(error)) return SAVE_ERROR.conflict;
  if (validationErrorsOf(error) !== null || tourSlugTakenOf(error) !== null) return null;
  return SAVE_ERROR.failed;
}

/** A control of the form that is no field of the api. */
type ControlId = 'addLine' | `itinerary[${number}].${'up' | 'down'}`;

export function useTourForm(tour: AdminTour | null) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { locale: adminLocale } = useLocale();
  const save = useSaveTour();
  // The cover uploads the moment it is chosen; the save only sends its id.
  const image = useImageUpload(tour?.coverImage ?? null);
  const { savedAt, markSaved } = useSaveStatus();
  const baseId = useId();
  const [values, setValues] = useState<TourFormValues>(() =>
    tour ? tourFormOf(tour, adminLocale) : emptyTourForm(),
  );
  const [tab, setTab] = useState<ContentLocale>(FIRST_TAB);
  const [errors, setErrors] = useState<TourFieldError[]>([]);
  // After a save that failed its checks, every change checks the form again, so an error leaves once it is fixed.
  const [checking, setChecking] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);
  // The element to focus once the lines have rendered, after one is added, moved or removed: a new object each time.
  const [focusRequest, setFocusRequest] = useState<{ id: string } | null>(null);
  // Where the line last moved is now, counted from 0, for the status a screen reader reads.
  const [movedTo, setMovedTo] = useState<number | null>(null);

  // A save that could not go: the focus goes to the error summary (ADM-TRIP02.5), once it is in the page.
  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  useEffect(() => {
    if (focusRequest !== null) document.getElementById(focusRequest.id)?.focus();
  }, [focusRequest]);

  function update(next: TourFormValues) {
    setValues(next);
    if (checking) setErrors(validateTourForm(next));
  }

  function showErrors(found: TourFieldError[]) {
    setErrors(found);
    setChecking(true);
    setSummaryFocus((count) => count + 1);
  }

  /** The id of the field of `field`; its error is `<id>-error`. */
  function idOf(field: TourField | ControlId): string {
    return `${baseId}-${field.replaceAll(/[^a-zA-Z0-9]/g, '-')}`;
  }

  /** Puts a saved tour in place of what the form holds. */
  function open(saved: AdminTour) {
    setErrors([]);
    setChecking(false);
    setMovedTo(null);
    setValues(tourFormOf(saved, adminLocale));
    image.reset(saved.coverImage);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Save is held while the tour saves or its cover uploads (ADM-TRIP02.12).
    if (save.isPending || image.isUploading) return;
    const found = validateTourForm(values);
    // A refused cover keeps the tour from being saved until another is chosen or it is removed (AC16).
    if (found.length > 0 || image.error !== null) {
      save.reset();
      showErrors(found);
      return;
    }
    setErrors([]);
    const input = tourInputOf(values, image.imageId);
    save.mutate(
      { tourId: tour?.id ?? null, input, version: tour?.version ?? 0 },
      {
        onSuccess: (saved) => {
          markSaved(saved.updatedAt);
          // A new tour moves to its own URL, where the form opens on it (ADM-TRIP02.2).
          if (tour === null) void navigate(paths.dayTrip.getHref(saved.id), { replace: true });
          else open(saved);
        },
        onError: (error) => {
          // Signed out, or the session ended: sign in again, then the admin comes back to this page.
          if (isApiError(error) && error.status === HTTP_UNAUTHORIZED)
            getApiAuth().onUnauthorized();
          const fieldErrors = validationErrorsOf(error);
          if (fieldErrors) {
            const refused = tourFieldErrorsOf(fieldErrors, input);
            // The api no longer has the cover, as one left unsaved for 24 hours: the field asks to choose it again.
            if (refused.some((entry) => entry.field === COVER_IMAGE_FIELD))
              image.reject(IMAGE_ERROR.gone);
            showErrors(refused.filter((entry) => entry.field !== COVER_IMAGE_FIELD));
            return;
          }
          const taken = tourSlugTakenOf(error);
          if (taken) showErrors([slugTakenError(taken.locale)]);
        },
      },
    );
  }

  /** After a 409: the tour as it is saved now, in place of what the form holds. */
  async function reload() {
    if (tour === null) return;
    const fresh = await queryClient.fetchQuery({ ...adminTourQueryOptions(tour.id), staleTime: 0 });
    save.reset();
    open(fresh);
  }

  /** From a link of the error summary: the tab of the field, if any, then the focus on it. */
  function goToField({ field, locale }: TourFieldError) {
    if (field === null) return;
    if (locale !== null) flushSync(() => setTab(locale));
    document.getElementById(idOf(field))?.focus();
  }

  function setPrice(vehicleType: VehicleType, text: string) {
    update({ ...values, prices: { ...values.prices, [vehicleType]: text } });
  }

  /** ADM-TRIP02.9: a valid price shows in the digit groups of the admin, "700.000", once the field is left. */
  function formatPrice(vehicleType: VehicleType) {
    const read = readPrice(values.prices[vehicleType]);
    if (read.status !== 'valid') return;
    const text = formatWholeNumber(read.value, adminLocale);
    if (text !== values.prices[vehicleType]) setPrice(vehicleType, text);
  }

  /** Changes a part of a line; a change of kind keeps the value of the other kind (ADM-TRIP02.14). */
  function setLine(index: number, change: Partial<Omit<ItineraryRow, 'key'>>) {
    const itinerary = values.itinerary.map((row, at) =>
      at === index ? { ...row, ...change } : row,
    );
    update({ ...values, itinerary });
  }

  function formatLineTime(index: number) {
    const time = values.itinerary[index]?.time ?? '';
    if (formatTime(time) !== time) setLine(index, { time: formatTime(time) });
  }

  function addLine() {
    if (values.itinerary.length >= TOUR_LIMITS.items) return;
    const row = itineraryRowOf(ITINERARY_KIND.place);
    update({ ...values, itinerary: [...values.itinerary, row] });
    setMovedTo(null);
    setFocusRequest({ id: idOf(`itinerary[${values.itinerary.length}].time`) });
  }

  /**
   * ADM-TRIP02.14 as ADM-TRIP01.7: the line swaps with its neighbour, and the focus stays on the button just pressed,
   * which moved with its row; a browser drops the focus of an element the DOM moves.
   */
  function moveLine(index: number, step: Move) {
    const target = index + step;
    if (target < 0 || target >= values.itinerary.length) return;
    update({ ...values, itinerary: movedStops(values.itinerary, index, step) });
    setMovedTo(target);
    setFocusRequest({ id: idOf(`itinerary[${target}].${step === MOVE.up ? 'up' : 'down'}`) });
  }

  /** ADM-TRIP02.14: the line goes at once; the focus goes to the line now in its place, or to "Thêm dòng". */
  function removeLine(index: number) {
    const itinerary = values.itinerary.filter((_row, at) => at !== index);
    update({ ...values, itinerary });
    setMovedTo(null);
    const next = Math.min(index, itinerary.length - 1);
    setFocusRequest({ id: idOf(next >= 0 ? `itinerary[${next}].time` : 'addLine') });
  }

  function setTranslation(locale: ContentLocale, change: Partial<RouteTranslationValues>) {
    const translation = { ...values.translations[locale], ...change };
    update({ ...values, translations: { ...values.translations, [locale]: translation } });
  }

  const errorOf = (field: TourField): TourErrorCode | undefined =>
    errors.find((error) => error.field === field)?.error;

  return {
    values,
    setGeneral: (field: 'startPlaceId' | 'durationMinutes', text: string) =>
      update({ ...values, [field]: text }),
    setPrice,
    formatPrice,
    setVisible: (isVisible: boolean) => update({ ...values, isVisible }),
    setLine,
    formatLineTime,
    addLine,
    moveLine,
    removeLine,
    movedTo,
    /** ADM-TRIP02.14: from "Nhập chữ" of a line to its text in the tab in view. */
    goToItemText: (index: number) =>
      document.getElementById(idOf(`itinerary[${index}].texts.${tab}`))?.focus(),
    setItemText: (index: number, locale: ContentLocale, text: string) => {
      const row = values.itinerary[index];
      if (row) setLine(index, { texts: { ...row.texts, [locale]: text } });
    },
    setText: (locale: ContentLocale, part: TranslationPart, text: string) =>
      setTranslation(locale, { [part]: text }),
    setStatus: (locale: ContentLocale, status: TranslationStatus) =>
      setTranslation(locale, { status }),
    /** ADM-TRIP02.17: the old URL of this language will move to the new one, once saved. */
    slugRedirects: (locale: ContentLocale) =>
      slugChanged(tour?.translations[locale], values.translations[locale].slug),
    tab,
    selectTab: setTab,
    // The cover comes after the general card, as in the form; its error stays in the summary until the field is right.
    errors: checking && image.error !== null ? withTourCoverError(errors) : errors,
    errorOf,
    localeHasErrors: (locale: ContentLocale) => errors.some((error) => error.locale === locale),
    idOf,
    goToField,
    summaryRef,
    submit,
    isSaving: save.isPending,
    /** Save does nothing while the tour saves or its cover uploads. */
    isSaveHeld: save.isPending || image.isUploading,
    image,
    saveErrorKey: save.isError ? saveErrorKey(save.error) : null,
    reload,
    savedAt,
  };
}

export type TourFormModel = ReturnType<typeof useTourForm>;
