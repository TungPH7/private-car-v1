'use client';

// A type import: the client loads this file, and the schema file runs Zod, which is server-only in the web.
import type { VehicleType } from '~/lib/routes/route-schema';
import {
  type ChangeEvent,
  type FormEvent,
  type RefObject,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { createTranslator, useLocale, useTranslations } from 'next-intl';

import { defaultLocale, isLocale } from '~/config/i18n';
import { whatsAppMessageUrl } from '~/features/message-bar/model/build-message';
import {
  clampPassengers,
  PASSENGERS_DEFAULT,
  PASSENGERS_MAX,
  PASSENGERS_MIN,
  stepPassengers,
} from '~/features/message-bar/model/passengers';
import {
  buildTripMessage,
  type TripOption,
  type TripSummaryMessages,
} from '~/features/trip-booking/model/build-trip-message';
import { isTripDatePast, vietnamToday } from '~/features/trip-booking/model/trip-date';
import { type LeadLocation, trackLead } from '~/lib/analytics/lead';

/** The features of `window.open` for a chat app: a new tab that cannot reach back to this page (NFR11). */
const OPEN_FEATURES = 'noopener,noreferrer';

/** The language of the summary line of the message, whose strings come from en.json. */
const SUMMARY_LOCALE = 'en';

/** The name of the radios of the field Car, whose value is a vehicle type. */
export const CAR_FIELD = 'car';

interface TripBookingFormOptions {
  /** https://wa.me/<number> of the configuration. */
  readonly whatsAppHref: string;
  readonly brandName: string;
  readonly options: readonly TripOption[];
  readonly location: LeadLocation;
  /** The strings of the English summary line; none on /en (AC6). */
  readonly summaryMessages?: TripSummaryMessages | undefined;
}

interface TripBookingFormState {
  /** The place in `options` of the one chosen: the tour of the page, or a package. */
  readonly optionIndex: number;
  /** The cars of that option. */
  readonly vehicleTypes: readonly VehicleType[];
  /** The car chosen when the cars of that option show: the first one, or the one the guest had chosen before. */
  readonly startVehicleType: VehicleType | undefined;
  /** How many times the guest changed the package: each time, a status tells that the cars changed. */
  readonly optionChanges: number;
  /** The `min` of the date: today in Vietnam, never in the server's HTML, which lies in a cache. */
  readonly dateMin: string | undefined;
  readonly datePast: boolean;
  readonly fewerDisabled: boolean;
  readonly moreDisabled: boolean;
  readonly dateRef: RefObject<HTMLInputElement | null>;
  readonly passengersRef: RefObject<HTMLInputElement | null>;
  readonly onOptionChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  readonly onDateChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onPassengersBlur: () => void;
  readonly onFewer: () => void;
  readonly onMore: () => void;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

const subscribeNoop = () => () => {};

/** Today in Vietnam once the page has hydrated, and nothing before. */
function useVietnamToday(): string | undefined {
  return useSyncExternalStore(
    subscribeNoop,
    () => vietnamToday(Date.now()),
    () => undefined,
  );
}

/** The car chosen in the form when it is one of these cars, or the first of them. */
function chosenVehicleType(
  form: HTMLFormElement | null,
  vehicleTypes: readonly VehicleType[] = [],
): VehicleType | undefined {
  const chosen = form ? new FormData(form).get(CAR_FIELD) : null;
  return vehicleTypes.find((vehicleType) => vehicleType === chosen) ?? vehicleTypes[0];
}

/**
 * The logic of the WhatsApp forms of Epic PCAR-104 (USR-TRIP02.15–.20, USR-TRIP03.14–.20): the values of the fields, the
 * cars of the package chosen (AC12), the passengers from 1 to 20, the check of the date against today in Vietnam at the
 * moment of the press (AC7, NFR18), and the submit. The submit opens https://wa.me/<number> of the configuration in a
 * new tab, with the message written in advance in its `text` (AC6), then sends the generate_lead of the form, with
 * nothing the guest chose: the tab opens first, and the event never holds it back. What the guest chooses goes nowhere
 * else (NFR11).
 *
 * The date, the passengers and the car live in their fields, not in the state: React would put back the value of the
 * state over what the guest chose before the page hydrated. The submit reads what the form shows.
 */
export function useTripBookingForm({
  whatsAppHref,
  brandName,
  options,
  location,
  summaryMessages,
}: TripBookingFormOptions): TripBookingFormState {
  const line = useTranslations('TripBooking.message');
  const pageLocale = useLocale();
  const dateMin = useVietnamToday();
  const [optionIndex, setOptionIndex] = useState(0);
  const [optionChanges, setOptionChanges] = useState(0);
  const [startVehicleType, setStartVehicleType] = useState(options[0]?.vehicleTypes[0]);
  const [datePast, setDatePast] = useState(false);
  const [passengers, setPassengers] = useState(PASSENGERS_DEFAULT);
  const dateRef = useRef<HTMLInputElement>(null);
  const passengersRef = useRef<HTMLInputElement>(null);
  const option = options[optionIndex];

  /** The number in the field, which the guest may have typed without leaving it, brought into the range. */
  const readPassengers = () => clampPassengers(passengersRef.current?.value ?? '', passengers);

  const showPassengers = (count: number) => {
    setPassengers(count);
    if (passengersRef.current) passengersRef.current.value = String(count);
    return count;
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const vehicleType = chosenVehicleType(event.currentTarget, option?.vehicleTypes);
    if (!option || !vehicleType) return;
    const passengerCount = showPassengers(readPassengers());
    const date = dateRef.current?.value ?? '';
    if (isTripDatePast(date, Date.now())) {
      setDatePast(true);
      dateRef.current?.focus();
      return;
    }
    const summary = summaryMessages
      ? createTranslator({
          locale: SUMMARY_LOCALE,
          messages: { summary: summaryMessages },
          namespace: 'summary',
        })
      : undefined;
    const message = buildTripMessage(
      { subject: option.subject, date, passengers: passengerCount, vehicleType },
      {
        locale: isLocale(pageLocale) ? pageLocale : defaultLocale,
        brand: brandName,
        line: (key, values) => line(key, values),
        summary: summary && ((key, values) => summary(key, values)),
      },
    );
    window.open(whatsAppMessageUrl(whatsAppHref, message), '_blank', OPEN_FEATURES);
    trackLead('whatsapp', location);
  };

  return {
    optionIndex,
    vehicleTypes: option?.vehicleTypes ?? [],
    startVehicleType,
    optionChanges,
    dateMin,
    datePast,
    fewerDisabled: passengers <= PASSENGERS_MIN,
    moreDisabled: passengers >= PASSENGERS_MAX,
    dateRef,
    passengersRef,
    onOptionChange: (event) => {
      const index = Number(event.target.value);
      setOptionIndex(index);
      setOptionChanges((changes) => changes + 1);
      // The car stays when the new package has it too; if not, its first car (USR-TRIP03.15).
      setStartVehicleType(chosenVehicleType(event.target.form, options[index]?.vehicleTypes));
    },
    onDateChange: (event) => {
      if (datePast && !isTripDatePast(event.target.value, Date.now())) setDatePast(false);
    },
    onPassengersBlur: () => showPassengers(readPassengers()),
    onFewer: () => showPassengers(stepPassengers(readPassengers(), -1)),
    onMore: () => showPassengers(stepPassengers(readPassengers(), 1)),
    onSubmit,
  };
}
