'use client';

import { useId } from 'react';

import { useTranslations } from 'next-intl';

import {
  AlertIcon,
  CalendarIcon,
  ChatIcon,
  FlagIcon,
  MinusIcon,
  PinIcon,
  PlusIcon,
  SwapIcon,
  UsersIcon,
} from '~/components/icon';
import { useHydrated } from '~/components/use-hydrated';
import { useMessageBarForm } from '~/features/message-bar/components/use-message-bar-form';
import { type SummaryMessages } from '~/features/message-bar/model/build-message';
import { type MessagePlace } from '~/features/message-bar/model/match-airport';
import { PASSENGERS_MAX, PASSENGERS_MIN } from '~/features/message-bar/model/passengers';
import { hideChatFabInView } from '~/lib/chat/hide-chat-fab';

import styles from './message-bar.module.css';

/** The names of the fields, which the browser and its tools use to tell them apart; the form is never sent to a server. */
const FIELD_NAMES = {
  from: 'from',
  to: 'to',
  pickupTime: 'pickup-time',
  passengers: 'passengers',
} as const;

/** The longest From or To, so the link to WhatsApp stays short (NFR12 of PCAR-52). */
const PLACE_MAX_LENGTH = 100;

interface MessageBarFormProps {
  /** https://wa.me/<number>, from the WhatsApp channel of the configuration, its number already checked. */
  whatsAppHref: string;
  /** The brand name of the configuration, for the greeting of the message (AC2). */
  brandName: string;
  /**
   * The places of the visible routes of the language: their names in that language are the suggestions of From and To
   * (AC4); their English names and airports are for the message (AC2, AC5).
   */
  places: readonly MessagePlace[];
  /** The strings of the English summary line of the message, on every page but /en (AC3). */
  summaryMessages?: SummaryMessages | undefined;
}

/**
 * The message bar of the home page (USR-HOME01.22–.29 of PCAR-52): a form on the liquid glass of the hero, with From,
 * To, Pickup time and Passengers, and the button that opens WhatsApp. The only client component of the bar; its whole
 * markup, the suggestions included, is in the HTML of the server (AC1). Until the page hydrates, the button is a link to
 * https://wa.me/<number>, so a guest who taps early still reaches WhatsApp (NFR23); then it sends the form, which checks
 * the pickup time first (AC7), then opens WhatsApp with the message written in advance and sends its generate_lead
 * (AC2, AC11). The browser checks nothing itself (`noValidate`): its own bubble would show in the language of the
 * browser, not of the page.
 */
export function MessageBarForm({
  whatsAppHref,
  brandName,
  places,
  summaryMessages,
}: MessageBarFormProps) {
  const t = useTranslations('MessageBar');
  const hydrated = useHydrated();
  const { toRef, pickupRef, ...form } = useMessageBarForm({
    whatsAppHref,
    brandName,
    places,
    summaryMessages,
  });
  const id = useId();
  const placesId = `${id}-places`;
  const pickupErrorId = `${id}-pickup-error`;
  const passengersLabelId = `${id}-passengers-label`;
  const passengersId = `${id}-passengers`;

  const buttonContent = (
    <>
      <ChatIcon />
      {t('submit')} <span className={styles.srOnly}>{t('opensInNewTab')}</span>
    </>
  );
  const buttonClass = 'ld-btn ld-btn--primary ld-btn--lg';

  return (
    <form
      className="ld-search ld-glass-liquid"
      aria-label={t('formLabel')}
      noValidate
      onSubmit={form.onSubmit}
    >
      {/* USR-HOME01.23 */}
      <label className="ld-search__field">
        <span className="ld-search__icon">
          <PinIcon />
        </span>
        <span className="ld-search__text">
          <span className="ld-search__label">{t('from')}</span>
          <input
            className="ld-search__input"
            type="text"
            name={FIELD_NAMES.from}
            list={placesId}
            value={form.from}
            onChange={form.onFromChange}
            onKeyDown={form.onPlaceKeyDown}
            onBlur={form.onPlaceBlur}
            placeholder={t('placePlaceholder')}
            maxLength={PLACE_MAX_LENGTH}
            autoComplete="off"
            enterKeyHint="next"
          />
        </span>
      </label>
      {/* USR-HOME01.24: right after From in the DOM, as ld-search__swap needs. */}
      <button
        className="ld-search__swap"
        type="button"
        aria-label={t('swap')}
        onClick={form.onSwap}
      >
        <SwapIcon />
      </button>
      {/* USR-HOME01.25 */}
      <label className="ld-search__field">
        <span className="ld-search__icon">
          <FlagIcon />
        </span>
        <span className="ld-search__text">
          <span className="ld-search__label">{t('to')}</span>
          <input
            ref={toRef}
            className="ld-search__input"
            type="text"
            name={FIELD_NAMES.to}
            list={placesId}
            value={form.to}
            onChange={form.onToChange}
            onKeyDown={form.onPlaceKeyDown}
            onBlur={form.onPlaceBlur}
            placeholder={t('placePlaceholder')}
            maxLength={PLACE_MAX_LENGTH}
            autoComplete="off"
            enterKeyHint="next"
          />
        </span>
      </label>
      {/* The suggestions of From and To, one list for both (AC4). */}
      <datalist id={placesId}>
        {places.map((place) => (
          <option key={place.name} value={place.name} />
        ))}
      </datalist>
      {/* USR-HOME01.26 and its error USR-HOME01.27 */}
      <div className="ld-search__cell">
        <label className="ld-search__field">
          <span className="ld-search__icon">
            <CalendarIcon />
          </span>
          <span className="ld-search__text">
            <span className="ld-search__label">{t('pickupTime')}</span>
            <input
              ref={pickupRef}
              className="ld-search__input"
              type="datetime-local"
              name={FIELD_NAMES.pickupTime}
              value={form.pickupTime}
              min={form.pickupMin}
              onFocus={form.onPickupFocus}
              onChange={form.onPickupChange}
              aria-invalid={form.pickupTimePast ? true : undefined}
              aria-describedby={form.pickupTimePast ? pickupErrorId : undefined}
            />
          </span>
        </label>
        {form.pickupTimePast ? (
          <p id={pickupErrorId} className="ld-search__error" role="alert">
            <AlertIcon />
            {t('pickupTimePast')}
          </p>
        ) : null}
      </div>
      {/* USR-HOME01.28 */}
      <div className="ld-search__field">
        <span className="ld-search__icon">
          <UsersIcon />
        </span>
        <span className="ld-search__text">
          <span id={passengersLabelId} className="ld-search__label">
            {t('passengers')}
          </span>
          <span className="ld-stepper" role="group" aria-labelledby={passengersLabelId}>
            <button
              className="ld-stepper__btn"
              type="button"
              aria-label={t('fewerPassengers')}
              aria-controls={passengersId}
              aria-disabled={form.fewerDisabled}
              onClick={form.onFewer}
            >
              <MinusIcon />
            </button>
            <input
              id={passengersId}
              className="ld-stepper__input"
              type="number"
              name={FIELD_NAMES.passengers}
              inputMode="numeric"
              min={PASSENGERS_MIN}
              max={PASSENGERS_MAX}
              value={form.passengersText}
              onChange={form.onPassengersChange}
              onBlur={form.onPassengersBlur}
              aria-labelledby={passengersLabelId}
            />
            <button
              className="ld-stepper__btn"
              type="button"
              aria-label={t('morePassengers')}
              aria-controls={passengersId}
              aria-disabled={form.moreDisabled}
              onClick={form.onMore}
            >
              <PlusIcon />
            </button>
          </span>
        </span>
      </div>
      {/* USR-HOME01.29: a link to WhatsApp until the page hydrates, then the submit of the form. */}
      {hydrated ? (
        <button ref={hideChatFabInView} className={buttonClass} type="submit">
          {buttonContent}
        </button>
      ) : (
        <a className={buttonClass} href={whatsAppHref} target="_blank" rel="noopener noreferrer">
          {buttonContent}
        </a>
      )}
    </form>
  );
}
