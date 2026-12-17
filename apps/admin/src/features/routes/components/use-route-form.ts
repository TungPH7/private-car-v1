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
import {
  type AdminRoute,
  adminRouteQueryOptions,
  isRouteConflict,
  slugTakenOf,
  type TranslationStatus,
  useSaveRoute,
  type VehicleType,
} from '@/features/routes/api/routes';
import {
  COVER_IMAGE_FIELD,
  emptyRouteForm,
  formatWholeNumber,
  readPrice,
  type RouteErrorCode,
  type RouteField,
  type RouteFieldError,
  routeFieldErrorsOf,
  type RouteFormValues,
  routeFormOf,
  routeInputOf,
  slugChanged,
  slugTakenError,
  stopOf,
  type TranslationPart,
  validateRouteForm,
  withCoverImageError,
} from '@/features/routes/model/route-form-schema';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useLocale } from '@/lib/i18n/use-locale';
import { useSaveStatus } from '@/stores/ui/use-save-status';

// The logic of the route form (ADM-ROUT02.5–.25): the values of the general card, the cover, the stops and the 6
// languages, all in one state, so a tab out of view keeps its text and a save always sends the 6 translations; the tab
// in view; the errors of the fields and their summary; and the save with what a failed one says. The components only
// lay it out; the rules themselves are in model/route-form-schema.ts.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const FIRST_TAB: ContentLocale = 'en';

/** The message of a failed save (ADM-ROUT02.25), as a key of the routes namespace. */
export const SAVE_ERROR = {
  forbidden: 'saveErrors.forbidden',
  conflict: 'saveErrors.conflict',
  failed: 'saveErrors.failed',
} as const satisfies Record<string, ParseKeys<'routes'>>;

export type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says under Save: no right for a 403 (AC44), saved elsewhere for a 409 OPTIMISTIC_LOCK_CONFLICT
 * (NFR10), and check the network then try again for anything else. A 401 says nothing, as the admin goes to sign in
 * again, and neither does a 400 VALIDATION_FAILED or a 409 ROUTE_SLUG_TAKEN, whose errors go under their fields.
 */
export function saveErrorKey(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isRouteConflict(error)) return SAVE_ERROR.conflict;
  if (validationErrorsOf(error) !== null || slugTakenOf(error) !== null) return null;
  return SAVE_ERROR.failed;
}

/** A field of the general card that holds text (ADM-ROUT02.7–.10). */
export type GeneralTextField =
  | 'originPlaceId'
  | 'destinationPlaceId'
  | 'distanceKm'
  | 'durationMinutes';

/** A step of a stop in the list: up or down one row (ADM-ROUT02.15). */
export type StopMove = -1 | 1;

/** `values` with the text of `part` in `locale` set to `text`. */
export function withText(
  values: RouteFormValues,
  locale: ContentLocale,
  part: TranslationPart,
  text: string,
): RouteFormValues {
  const translation = { ...values.translations[locale], [part]: text };
  return { ...values, translations: { ...values.translations, [locale]: translation } };
}

/** `stops` with the row at `index` swapped with its neighbour `step` rows away; the same list at either end. */
export function movedStops<T>(stops: readonly T[], index: number, step: StopMove): T[] {
  const target = index + step;
  const moving = stops[index];
  const other = stops[target];
  if (moving === undefined || other === undefined) return [...stops];
  const next = [...stops];
  next[index] = other;
  next[target] = moving;
  return next;
}

export function useRouteForm(route: AdminRoute | null) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { locale: adminLocale } = useLocale();
  const save = useSaveRoute();
  // The cover uploads the moment it is chosen; the save only sends its id (section "Ảnh" of the plan).
  const image = useImageUpload(route?.coverImage ?? null);
  const { savedAt, markSaved } = useSaveStatus();
  const baseId = useId();
  const [values, setValues] = useState<RouteFormValues>(() =>
    route ? routeFormOf(route, adminLocale) : emptyRouteForm(),
  );
  const [tab, setTab] = useState<ContentLocale>(FIRST_TAB);
  const [errors, setErrors] = useState<RouteFieldError[]>([]);
  // After a save that failed its checks, every change checks the form again, so an error leaves once it is fixed.
  const [checking, setChecking] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);
  // The element to focus once the stops have rendered, after a stop is added or removed: a new object each time.
  const [focusRequest, setFocusRequest] = useState<{ id: string } | null>(null);

  // A save that could not go: the focus goes to the error summary (ADM-ROUT02.5), once it is in the page.
  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  useEffect(() => {
    if (focusRequest !== null) document.getElementById(focusRequest.id)?.focus();
  }, [focusRequest]);

  function update(next: RouteFormValues) {
    setValues(next);
    if (checking) setErrors(validateRouteForm(next));
  }

  function showErrors(found: RouteFieldError[]) {
    setErrors(found);
    setChecking(true);
    setSummaryFocus((count) => count + 1);
  }

  /** The id of the field of `field`; its error is `<id>-error`. */
  function idOf(field: RouteField | 'addStop'): string {
    return `${baseId}-${field.replaceAll(/[^a-zA-Z0-9]/g, '-')}`;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Save is held while the route saves or its cover uploads (ADM-ROUT02.14).
    if (save.isPending || image.isUploading) return;
    const found = validateRouteForm(values);
    // A refused cover keeps the route from being saved until another is chosen or it is removed (AC41).
    if (found.length > 0 || image.error !== null) {
      save.reset();
      showErrors(found);
      return;
    }
    setErrors([]);
    const input = routeInputOf(values, image.imageId);
    save.mutate(
      { routeId: route?.id ?? null, input, version: route?.version ?? 0 },
      {
        onSuccess: (saved) => {
          markSaved(saved.updatedAt);
          // A new route moves to its own URL, where the form opens on it (ADM-ROUT02.2).
          if (route === null) void navigate(paths.route.getHref(saved.id), { replace: true });
          else {
            setValues(routeFormOf(saved, adminLocale));
            image.reset(saved.coverImage);
          }
        },
        onError: (error) => {
          // Signed out, or the session ended: sign in again, then the admin comes back to this page.
          if (isApiError(error) && error.status === HTTP_UNAUTHORIZED)
            getApiAuth().onUnauthorized();
          const fieldErrors = validationErrorsOf(error);
          if (fieldErrors) {
            const found = routeFieldErrorsOf(fieldErrors, input);
            // The api no longer has the cover, as one left unsaved for 24 hours: the field asks to choose it again.
            if (found.some((entry) => entry.field === COVER_IMAGE_FIELD))
              image.reject(IMAGE_ERROR.gone);
            showErrors(found.filter((entry) => entry.field !== COVER_IMAGE_FIELD));
            return;
          }
          const taken = slugTakenOf(error);
          if (taken) showErrors([slugTakenError(taken.locale)]);
        },
      },
    );
  }

  /** After a 409: the route as it is saved now, in place of what the form holds. */
  async function reload() {
    if (route === null) return;
    const fresh = await queryClient.fetchQuery({
      ...adminRouteQueryOptions(route.id),
      staleTime: 0,
    });
    save.reset();
    setErrors([]);
    setChecking(false);
    setValues(routeFormOf(fresh, adminLocale));
    image.reset(fresh.coverImage);
  }

  /** From a link of the error summary: the tab of the field, if any, then the focus on it. */
  function goToField(error: RouteFieldError) {
    if (error.field === null) return;
    const { field, locale } = error;
    if (locale !== null) flushSync(() => setTab(locale));
    document.getElementById(idOf(field))?.focus();
  }

  function setPrice(vehicleType: VehicleType, text: string) {
    update({ ...values, prices: { ...values.prices, [vehicleType]: text } });
  }

  /** ADM-ROUT02.11: a valid price shows in the digit groups of the admin, "1.200.000", once the field is left. */
  function formatPrice(vehicleType: VehicleType) {
    const read = readPrice(values.prices[vehicleType]);
    if (read.status !== 'valid') return;
    const text = formatWholeNumber(read.value, adminLocale);
    if (text !== values.prices[vehicleType]) setPrice(vehicleType, text);
  }

  function addStop() {
    update({ ...values, stops: [...values.stops, stopOf('')] });
    setFocusRequest({ id: idOf(`stopPlaceIds[${values.stops.length}]`) });
  }

  /** The id of Up or Down of the stop at `index`. */
  function stopButtonId(index: number, step: StopMove): string {
    return `${idOf(`stopPlaceIds[${index}]`)}-${step === 1 ? 'down' : 'up'}`;
  }

  /**
   * ADM-ROUT02.15 as ADM-ROUT01.7: the stop swaps with its neighbour, and the focus stays on the button just pressed,
   * which moved with its row; a browser drops the focus of an element the DOM moves.
   */
  function moveStop(index: number, step: StopMove) {
    const target = index + step;
    if (target < 0 || target >= values.stops.length) return;
    update({ ...values, stops: movedStops(values.stops, index, step) });
    setFocusRequest({ id: stopButtonId(target, step) });
  }

  /** ADM-ROUT02.15: the row goes at once; the focus goes to the row now in its place, or to "Thêm điểm dừng". */
  function removeStop(index: number) {
    const stops = values.stops.filter((_stop, at) => at !== index);
    update({ ...values, stops });
    const next = Math.min(index, stops.length - 1);
    setFocusRequest({ id: next >= 0 ? idOf(`stopPlaceIds[${next}]`) : idOf('addStop') });
  }

  const errorOf = (field: RouteField): RouteErrorCode | undefined =>
    errors.find((error) => error.field === field)?.error;

  return {
    values,
    setGeneral: (field: GeneralTextField, text: string) => update({ ...values, [field]: text }),
    setPrice,
    formatPrice,
    setVisible: (isVisible: boolean) => update({ ...values, isVisible }),
    setStop: (index: number, placeId: string) =>
      update({
        ...values,
        stops: values.stops.map((stop, at) => (at === index ? { ...stop, placeId } : stop)),
      }),
    moveStop,
    stopButtonId,
    addStop,
    removeStop,
    setText: (locale: ContentLocale, part: TranslationPart, text: string) =>
      update(withText(values, locale, part, text)),
    setStatus: (locale: ContentLocale, status: TranslationStatus) =>
      update({
        ...values,
        translations: {
          ...values.translations,
          [locale]: { ...values.translations[locale], status },
        },
      }),
    /** ADM-ROUT02.18: the old URL of this language will move to the new one, once saved. */
    slugRedirects: (locale: ContentLocale) =>
      slugChanged(route?.translations[locale], values.translations[locale].slug),
    tab,
    selectTab: setTab,
    // The cover comes after the general card, as in the form; its error stays in the summary until the field is right.
    errors: checking && image.error !== null ? withCoverImageError(errors) : errors,
    errorOf,
    localeHasErrors: (locale: ContentLocale) => errors.some((error) => error.locale === locale),
    idOf,
    goToField,
    summaryRef,
    submit,
    isSaving: save.isPending,
    /** Save does nothing while the route saves or its cover uploads. */
    isSaveHeld: save.isPending || image.isUploading,
    image,
    saveErrorKey: save.isError ? saveErrorKey(save.error) : null,
    reload,
    savedAt,
  };
}

export type RouteFormModel = ReturnType<typeof useRouteForm>;
