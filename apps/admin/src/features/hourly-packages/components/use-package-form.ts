import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { type ParseKeys } from 'i18next';

import { validationErrorsOf } from '@/features/places/api/places';
import { type VehicleType } from '@/features/routes/api/routes';
import { formatWholeNumber, readPrice } from '@/features/routes/model/route-form-schema';
import { MOVE, type Move } from '@/hooks/use-ordered-list';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useLocale } from '@/lib/i18n/use-locale';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import {
  type HourlyPackageSet,
  hourlyPackagesQueryOptions,
  isHourlyPackagesConflict,
  useSaveHourlyPackages,
} from '../api/hourly-packages';
import {
  emptyPackage,
  PACKAGE_LIMITS,
  type PackageErrorCode,
  packageErrorsOf,
  type PackageField,
  type PackageFieldError,
  packagesInputOf,
  type PackageValues,
  packageValuesOf,
  type PricePart,
  validatePackages,
} from '../model/package-form-rules';

// The logic of the form of the hourly packages (ADM-TRIP03.4–.15): every package in one state, in the order of the web;
// adding, moving and removing one, with where the focus goes; the errors of the fields and their summary; and the save
// of the whole list with what a failed one says. The components only lay it out; the rules are in
// model/package-form-rules.ts.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** The message of a failed save (ADM-TRIP03.14), as a key of the hourly-packages namespace. */
export const SAVE_ERROR = {
  forbidden: 'errors.forbidden',
  conflict: 'errors.conflict',
  failed: 'errors.saveFailed',
} as const satisfies Record<string, ParseKeys<'hourly-packages'>>;

export type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says under Save: no right for a 403 (AC18), saved elsewhere for a 409 (NFR9), and check the network
 * then try again for anything else. A 401 says nothing, as the admin goes to sign in again, and neither does a 400
 * VALIDATION_FAILED, whose errors go under their fields.
 */
function saveErrorKey(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isHourlyPackagesConflict(error)) return SAVE_ERROR.conflict;
  if (validationErrorsOf(error) !== null) return null;
  return SAVE_ERROR.failed;
}

/** A control of the form that is no field of the api. */
type ControlId = 'add' | `packages[${number}].${'up' | 'down'}`;

export function usePackageForm(initial: HourlyPackageSet) {
  const queryClient = useQueryClient();
  const { locale } = useLocale();
  const save = useSaveHourlyPackages();
  const { savedAt, markSaved } = useSaveStatus();
  const baseId = useId();
  const [packages, setPackages] = useState<PackageValues[]>(() => valuesOf(initial));
  // The version of the packages the form took, not of the query: a save must not go over a change it has not shown.
  const [version, setVersion] = useState(initial.version);
  const [errors, setErrors] = useState<PackageFieldError[]>([]);
  // After a save that failed its checks, every change checks the form again, so an error leaves once it is fixed.
  const [checking, setChecking] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);
  // The element to focus once the packages have rendered, after one is added, moved or removed: a new object each time.
  const [focusRequest, setFocusRequest] = useState<{ id: string } | null>(null);
  // Where the package last moved is now, counted from 0, for the status a screen reader reads.
  const [movedTo, setMovedTo] = useState<number | null>(null);

  // A save that could not go: the focus goes to the error summary (ADM-TRIP03.4), once it is in the page.
  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  useEffect(() => {
    if (focusRequest !== null) document.getElementById(focusRequest.id)?.focus();
  }, [focusRequest]);

  function valuesOf(set: HourlyPackageSet): PackageValues[] {
    return set.packages.map((one) => packageValuesOf(one, locale));
  }

  /** The id of a field or a control; the error of a field is `<id>-error`. */
  function idOf(name: PackageField | ControlId): string {
    return `${baseId}-${name.replaceAll(/[^a-zA-Z0-9]/g, '-')}`;
  }

  function update(next: PackageValues[]) {
    setPackages(next);
    if (checking) setErrors(validatePackages(next));
  }

  function showErrors(found: PackageFieldError[]) {
    setErrors(found);
    setChecking(true);
    setSummaryFocus((count) => count + 1);
  }

  /** Puts saved packages in place of what the form holds. */
  function open(saved: HourlyPackageSet) {
    setErrors([]);
    setChecking(false);
    setMovedTo(null);
    setPackages(valuesOf(saved));
    setVersion(saved.version);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const found = validatePackages(packages);
    if (found.length > 0) {
      save.reset();
      showErrors(found);
      return;
    }
    setErrors([]);
    const input = packagesInputOf(packages);
    save.mutate(
      { packages: input, version },
      {
        onSuccess: (saved) => {
          markSaved(saved.updatedAt ?? new Date().toISOString());
          open(saved);
        },
        onError: (error) => {
          // Signed out, or the session ended: sign in again, then the admin comes back to this page.
          if (isApiError(error) && error.status === HTTP_UNAUTHORIZED)
            getApiAuth().onUnauthorized();
          const refused = validationErrorsOf(error);
          if (refused) showErrors(packageErrorsOf(refused, input));
        },
      },
    );
  }

  /** After a 409: the packages as they are saved now, in place of what the form holds; if they do not load, nothing changes. */
  async function reload() {
    try {
      open(await queryClient.fetchQuery({ ...hourlyPackagesQueryOptions(), staleTime: 0 }));
      save.reset();
    } catch {
      // The message of the 409 and its button stay, to try again.
    }
  }

  function change(index: number, next: (one: PackageValues) => PackageValues) {
    update(packages.map((one, at) => (at === index ? next(one) : one)));
  }

  function setPrice(index: number, vehicleType: VehicleType, part: PricePart, text: string) {
    change(index, (one) => ({
      ...one,
      prices: { ...one.prices, [vehicleType]: { ...one.prices[vehicleType], [part]: text } },
    }));
  }

  /** ADM-TRIP03.9: a valid price shows in the digit groups of the admin, "800.000", once the field is left. */
  function formatPrice(index: number, vehicleType: VehicleType, part: PricePart) {
    const typed = packages[index]?.prices[vehicleType][part] ?? '';
    const read = readPrice(typed);
    if (read.status !== 'valid') return;
    const text = formatWholeNumber(read.value, locale);
    if (text !== typed) setPrice(index, vehicleType, part, text);
  }

  function add() {
    if (packages.length >= PACKAGE_LIMITS.packages) return;
    update([...packages, emptyPackage()]);
    setMovedTo(null);
    setFocusRequest({ id: idOf(`packages[${packages.length}].hours`) });
  }

  /**
   * ADM-TRIP03.11: the package swaps with its neighbour, and the focus stays on the button just pressed, which moved
   * with its block; a browser drops the focus of an element the DOM moves.
   */
  function move(index: number, step: Move) {
    const target = index + step;
    const one = packages[index];
    const neighbour = packages[target];
    if (!one || !neighbour) return;
    update(packages.map((each, at) => (at === index ? neighbour : at === target ? one : each)));
    setMovedTo(target);
    setFocusRequest({ id: idOf(`packages[${target}].${step === MOVE.up ? 'up' : 'down'}`) });
  }

  /** ADM-TRIP03.12: the package goes at once; the focus goes to the one now in its place, or to "Thêm gói". */
  function remove(index: number) {
    const rest = packages.filter((_one, at) => at !== index);
    update(rest);
    setMovedTo(null);
    const next = Math.min(index, rest.length - 1);
    setFocusRequest({ id: idOf(next >= 0 ? `packages[${next}].hours` : 'add') });
  }

  return {
    packages,
    isFull: packages.length >= PACKAGE_LIMITS.packages,
    setText: (index: number, name: 'hours' | 'kmLimit', text: string) =>
      change(index, (one) => ({ ...one, [name]: text })),
    setPrice,
    formatPrice,
    add,
    move,
    remove,
    movedTo,
    errors,
    errorOf: (field: PackageField): PackageErrorCode | undefined =>
      errors.find((error) => error.field === field)?.error,
    idOf,
    /** From a link of the error summary to the wrong field. */
    goToField: ({ field }: PackageFieldError) => {
      if (field !== null) document.getElementById(idOf(field))?.focus();
    },
    summaryRef,
    submit,
    isSaving: save.isPending,
    saveErrorKey: save.isError ? saveErrorKey(save.error) : null,
    reload,
    savedAt,
    locale,
  };
}

export type PackageFormModel = ReturnType<typeof usePackageForm>;
