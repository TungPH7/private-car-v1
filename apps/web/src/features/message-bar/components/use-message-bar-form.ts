'use client';

import {
  type ChangeEvent,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useRef,
  useState,
} from 'react';

import { createTranslator, useLocale, useTranslations } from 'next-intl';

import { defaultLocale, isLocale } from '~/config/i18n';
import {
  buildWhatsAppMessage,
  type SummaryMessages,
} from '~/features/message-bar/model/build-message';
import { type MessagePlace } from '~/features/message-bar/model/match-airport';
import {
  clampPassengers,
  PASSENGERS_DEFAULT,
  PASSENGERS_MAX,
  PASSENGERS_MIN,
  stepPassengers,
} from '~/features/message-bar/model/passengers';
import { isPickupTimePast, vietnamNow } from '~/features/message-bar/model/pickup-time';
import { trackLead } from '~/lib/analytics/lead';
import { whatsAppMessageUrl } from '~/lib/chat/message-link';

/** The features of `window.open` for a chat app: a new tab that cannot reach back to this page (NFR12). */
const OPEN_FEATURES = 'noopener,noreferrer';

/** The language of the summary line of the message, whose strings come from en.json. */
const SUMMARY_LOCALE = 'en';

interface MessageBarFormOptions {
  /** https://wa.me/<number> of the configuration. */
  readonly whatsAppHref: string;
  readonly brandName: string;
  readonly places: readonly MessagePlace[];
  /** The strings of the English summary line; none on /en (AC3). */
  readonly summaryMessages?: SummaryMessages | undefined;
}

interface MessageBarFormState {
  readonly from: string;
  readonly to: string;
  readonly pickupTime: string;
  /** The `min` of the pickup time: now in Vietnam, set when the guest comes to the field, never in the server's HTML. */
  readonly pickupMin: string | undefined;
  readonly pickupTimePast: boolean;
  /** The text of the field Passengers, which the guest may type, and the number it stands for. */
  readonly passengersText: string;
  readonly passengers: number;
  readonly fewerDisabled: boolean;
  readonly moreDisabled: boolean;
  readonly toRef: RefObject<HTMLInputElement | null>;
  readonly pickupRef: RefObject<HTMLInputElement | null>;
  readonly onFromChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onToChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onPlaceKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  readonly onPlaceBlur: (event: FocusEvent<HTMLInputElement>) => void;
  readonly onSwap: () => void;
  readonly onPickupFocus: () => void;
  readonly onPickupChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onPassengersChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onPassengersBlur: () => void;
  readonly onFewer: () => void;
  readonly onMore: () => void;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

/**
 * The logic of the message bar (USR-HOME01.22–.29 of PCAR-52): the values of its fields, the swap of From and To (AC9),
 * the passengers from 1 to 20 (AC8), the check of the pickup time against now in Vietnam (AC7), and the submit that
 * opens WhatsApp in a new tab (AC12). Enter in From or To moves on to the next field and sends nothing, so the guest
 * does not open WhatsApp when they have only filled the first field; Enter in the pickup time or Passengers sends the
 * form, as the button does. The submit opens https://wa.me/<number> of the configuration with the message written in
 * advance in its `text` (AC2, NFR12), then sends the generate_lead of the bar, with no word of the message (AC11): the
 * tab opens first, and the event never holds it back. What the guest types goes nowhere else.
 */
export function useMessageBarForm({
  whatsAppHref,
  brandName,
  places,
  summaryMessages,
}: MessageBarFormOptions): MessageBarFormState {
  const line = useTranslations('MessageBar.message');
  const pageLocale = useLocale();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [pickupMin, setPickupMin] = useState<string>();
  const [pickupTimePast, setPickupTimePast] = useState(false);
  const [passengers, setPassengers] = useState(PASSENGERS_DEFAULT);
  const [passengersText, setPassengersText] = useState(String(PASSENGERS_DEFAULT));
  const toRef = useRef<HTMLInputElement>(null);
  const pickupRef = useRef<HTMLInputElement>(null);
  /** The field From or To where Enter was pressed during this key press, whose submit moves on instead. */
  const enterIn = useRef<HTMLInputElement | null>(null);

  const setPassengerCount = (count: number) => {
    setPassengers(count);
    setPassengersText(String(count));
  };

  const onPlaceKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    // The browser may use the Enter to pick a suggestion of the list, so it is not prevented: when it sends the form
    // anyway, in the same key press, the submit moves on to the next field instead.
    enterIn.current = event.currentTarget;
    setTimeout(() => {
      enterIn.current = null;
    }, 0);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const enteredIn = enterIn.current;
    if (enteredIn) {
      enterIn.current = null;
      (enteredIn === toRef.current ? pickupRef.current : toRef.current)?.focus();
      return;
    }
    const passengerCount = clampPassengers(passengersText, passengers);
    setPassengerCount(passengerCount);
    // The value the field holds now: an autofill may set it with no input event, which the state never hears of.
    const pickupValue = pickupRef.current?.value ?? pickupTime;
    if (pickupValue !== pickupTime) setPickupTime(pickupValue);
    if (isPickupTimePast(pickupValue, Date.now())) {
      setPickupTimePast(true);
      pickupRef.current?.focus();
      return;
    }
    const summary = summaryMessages
      ? createTranslator({
          locale: SUMMARY_LOCALE,
          messages: { summary: summaryMessages },
          namespace: 'summary',
        })
      : undefined;
    const message = buildWhatsAppMessage(
      { from, to, pickupTime: pickupValue, passengers: passengerCount },
      places,
      {
        locale: isLocale(pageLocale) ? pageLocale : defaultLocale,
        brand: brandName,
        line: (key, values) => line(key, values),
        summary: summary && ((key, values) => summary(key, values)),
      },
    );
    window.open(whatsAppMessageUrl(whatsAppHref, message), '_blank', OPEN_FEATURES);
    trackLead('whatsapp', 'message_bar');
  };

  return {
    from,
    to,
    pickupTime,
    pickupMin,
    pickupTimePast,
    passengersText,
    passengers,
    fewerDisabled: passengers <= PASSENGERS_MIN,
    moreDisabled: passengers >= PASSENGERS_MAX,
    toRef,
    pickupRef,
    onFromChange: (event) => setFrom(event.target.value),
    onToChange: (event) => setTo(event.target.value),
    onPlaceKeyDown,
    // Firefox keeps the field scrolled to where the guest typed, so a long place would show its end and no ellipsis.
    onPlaceBlur: (event) => {
      event.currentTarget.scrollLeft = 0;
    },
    onSwap: () => {
      setFrom(to);
      setTo(from);
    },
    onPickupFocus: () => setPickupMin(vietnamNow(Date.now())),
    onPickupChange: (event) => {
      const { value } = event.target;
      setPickupTime(value);
      if (pickupTimePast && !isPickupTimePast(value, Date.now())) setPickupTimePast(false);
    },
    onPassengersChange: (event) => setPassengersText(event.target.value),
    onPassengersBlur: () => setPassengerCount(clampPassengers(passengersText, passengers)),
    // From the number in the field, which the guest may have typed without leaving it.
    onFewer: () =>
      setPassengerCount(stepPassengers(clampPassengers(passengersText, passengers), -1)),
    onMore: () => setPassengerCount(stepPassengers(clampPassengers(passengersText, passengers), 1)),
    onSubmit,
  };
}
