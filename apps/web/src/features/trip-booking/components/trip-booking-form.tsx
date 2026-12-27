'use client';

import { useId } from 'react';

import { useTranslations } from 'next-intl';

import { AlertIcon, ChatIcon, CheckIcon, MinusIcon, PlusIcon } from '~/components/icon';
import { useHydrated } from '~/components/use-hydrated';
import {
  PASSENGERS_DEFAULT,
  PASSENGERS_MAX,
  PASSENGERS_MIN,
} from '~/features/message-bar/model/passengers';
import {
  CAR_FIELD,
  useTripBookingForm,
} from '~/features/trip-booking/components/use-trip-booking-form';
import {
  type TripOption,
  type TripSummaryMessages,
} from '~/features/trip-booking/model/build-trip-message';
import { type LeadLocation } from '~/lib/analytics/lead';
import { hideChatFabInView } from '~/lib/chat/hide-chat-fab';

import styles from './trip-booking.module.css';

/** The names of the fields, which the browser and its tools use to tell them apart; the form is never sent to a server. */
const FIELD_NAMES = {
  package: 'package',
  date: 'date',
  passengers: 'passengers',
} as const;

interface TripBookingFormProps {
  /** https://wa.me/<number>, from the WhatsApp channel of the configuration, its number already checked. */
  readonly whatsAppHref: string;
  /** The brand name of the configuration, for the greeting of the message (AC6). */
  readonly brandName: string;
  /** The H3, which names the form. */
  readonly title: string;
  /** What the form can book: the tour of the page, or the hourly packages, for the field Package. */
  readonly options: readonly TripOption[];
  /** The place of the form in its generate_lead (NFR11). */
  readonly location: LeadLocation;
  /** The strings of the English summary line of the message, on every page but /en (AC6). */
  readonly summaryMessages?: TripSummaryMessages | undefined;
  readonly className?: string | undefined;
}

/**
 * The WhatsApp form of the page of a tour (USR-TRIP02.15–.20 of Epic PCAR-104): Date, Passengers and Car, none of them
 * required, and the button that opens WhatsApp. With packages to choose from, it has the field Package too, for the page
 * of the hourly car hire (USR-TRIP03.14–.20). The only client component of the form; its whole markup is in the HTML of
 * the server. Until the page hydrates, the button is a link to https://wa.me/<number>, so a guest who taps early still
 * reaches WhatsApp (NFR11); then it sends the form, which checks the date first (AC7). The browser checks nothing itself
 * (`noValidate`): its own bubble would show in the language of the browser, not of the page.
 */
export function TripBookingForm({
  title,
  options,
  className,
  ...formOptions
}: TripBookingFormProps) {
  const t = useTranslations('TripBooking');
  const tRoutes = useTranslations('Routes');
  const hydrated = useHydrated();
  const { dateRef, passengersRef, ...form } = useTripBookingForm({ options, ...formOptions });
  const id = useId();
  const titleId = `${id}-title`;
  const packageId = `${id}-package`;
  const dateId = `${id}-date`;
  const dateErrorId = `${id}-date-error`;
  const passengersLabelId = `${id}-passengers-label`;
  const passengersId = `${id}-passengers`;
  const packages = options.flatMap(({ subject }) => (subject.kind === 'package' ? [subject] : []));

  const buttonContent = (
    <>
      <ChatIcon />
      {t('submit')} <span className={styles.srOnly}>{t('opensInNewTab')}</span>
    </>
  );
  const buttonClass = 'ld-btn ld-btn--primary ld-btn--lg ld-btn--block';

  return (
    <form
      className={className ? `ld-booking ${className}` : 'ld-booking'}
      aria-labelledby={titleId}
      noValidate
      onSubmit={form.onSubmit}
    >
      {/* USR-TRIP02.15, USR-TRIP03.14 */}
      <h3 id={titleId} className="ld-booking__title">
        {title}
      </h3>
      {/* USR-TRIP03.15 */}
      {packages.length > 0 ? (
        <div className="ld-field">
          <label className="ld-field__label" htmlFor={packageId}>
            {t('package')}
          </label>
          <select
            id={packageId}
            className="ld-field__control"
            name={FIELD_NAMES.package}
            value={form.optionIndex}
            onChange={form.onOptionChange}
          >
            {/* The key is the place in the list, as the value is: two packages may have the same hours and km. */}
            {packages.map(({ hours, km }, index) => (
              <option key={index} value={index}>
                {t('packageName', { hours, km })}
              </option>
            ))}
          </select>
          <span className={styles.srOnly} role="status">
            {/* A new element for each change, so the same words are read again. */}
            {form.optionChanges > 0 ? (
              <span key={form.optionChanges}>{t('carOptionsUpdated')}</span>
            ) : null}
          </span>
        </div>
      ) : null}
      {/* USR-TRIP02.16 and its error USR-TRIP02.17 */}
      <div className="ld-field">
        <label className="ld-field__label" htmlFor={dateId}>
          {t('date')}
        </label>
        <input
          ref={dateRef}
          id={dateId}
          className="ld-field__control"
          type="date"
          name={FIELD_NAMES.date}
          min={form.dateMin}
          onChange={form.onDateChange}
          autoComplete="off"
          aria-invalid={form.datePast ? true : undefined}
          aria-describedby={form.datePast ? dateErrorId : undefined}
        />
        {form.datePast ? (
          <p id={dateErrorId} className="ld-field__error" role="alert">
            <AlertIcon />
            {t('datePast')}
          </p>
        ) : null}
      </div>
      {/* USR-TRIP02.18 */}
      <div className="ld-field ld-field--row">
        <span id={passengersLabelId} className="ld-field__label">
          {t('passengers')}
        </span>
        <span
          className="ld-stepper ld-stepper--solid"
          role="group"
          aria-labelledby={passengersLabelId}
        >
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
            ref={passengersRef}
            id={passengersId}
            className="ld-stepper__input"
            type="number"
            name={FIELD_NAMES.passengers}
            inputMode="numeric"
            min={PASSENGERS_MIN}
            max={PASSENGERS_MAX}
            defaultValue={PASSENGERS_DEFAULT}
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
      </div>
      {/* USR-TRIP02.19 */}
      <fieldset className="ld-field">
        <legend className="ld-field__label">{t('car')}</legend>
        {/* New radios for each package, so the car chosen starts from its cars. */}
        <div key={form.optionIndex} className="ld-choice">
          {form.vehicleTypes.map((vehicleType) => (
            <label key={vehicleType} className="ld-choice__option">
              <input
                className="ld-choice__input"
                type="radio"
                name={CAR_FIELD}
                value={vehicleType}
                defaultChecked={vehicleType === form.startVehicleType}
              />
              <CheckIcon />
              {tRoutes(`vehicle.${vehicleType}`)}
            </label>
          ))}
        </div>
      </fieldset>
      {/* USR-TRIP02.20: a link to WhatsApp until the page hydrates, then the submit of the form. */}
      {hydrated ? (
        <button ref={hideChatFabInView} className={buttonClass} type="submit">
          {buttonContent}
        </button>
      ) : (
        <a
          className={buttonClass}
          href={formOptions.whatsAppHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          {buttonContent}
        </a>
      )}
    </form>
  );
}
