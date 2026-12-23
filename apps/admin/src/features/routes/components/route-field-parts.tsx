import { type ComponentProps, useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { paths } from '@/config/paths';
import { type VehicleType } from '@/features/routes/api/routes';
import { readWholeNumber } from '@/features/routes/model/route-form-schema';
import { formatDuration } from '@/lib/i18n/format-route-length';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './route-form.module.css';
import { describedBy } from './use-route-field-text';

// The fields of the general card and the parts of a field, shared by the form of a route (ADM-ROUT02) and the form of a
// tour (ADM-TRIP02): each takes its value, its error and its words, and knows neither form.

const NS = 'routes';

/** A place a select of the form offers, named in the language of the admin. */
export interface PlaceOption {
  id: string;
  name: string;
}

/** The error under a field (ADM-ROUT02.5: "Mỗi ô sai cũng có lỗi riêng ngay dưới nó"), or nothing. */
export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (message === undefined) return null;
  return (
    <p id={id} className="field__error">
      <Icon name="alertCircle" className="field__error-icon" />
      {message}
    </p>
  );
}

interface PlaceSelectProps extends Omit<ComponentProps<'select'>, 'children'> {
  places: readonly PlaceOption[];
}

// ADM-ROUT02.7, .8, .15: a native select of the places, A to Z in the language of the admin, after "Chọn địa điểm".
export function PlaceSelect({ places, className, ...props }: PlaceSelectProps) {
  const { t } = useTranslation(NS);
  return (
    <select className={className ? `select ${className}` : 'select'} {...props}>
      <option value="">{t('form.choosePlace')}</option>
      {places.map((place) => (
        <option key={place.id} value={place.id}>
          {place.name}
        </option>
      ))}
    </select>
  );
}

interface FieldProps {
  /** The id of the field; its error is `<id>-error`. */
  id: string;
  label: string;
  value: string;
  error: string | undefined;
  onChange: (value: string) => void;
}

/** ADM-ROUT02.7, .8, ADM-TRIP02.7: a place, with the link that adds one, or that says to add one first. */
export function PlaceField({
  id,
  label,
  value,
  error,
  onChange,
  places,
}: FieldProps & { places: readonly PlaceOption[] }) {
  const { t } = useTranslation(NS);
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <PlaceSelect
        id={id}
        places={places}
        value={value}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={describedBy(error !== undefined && `${id}-error`)}
        onChange={(event) => onChange(event.target.value)}
      />
      <p className="field__hint">
        {places.length === 0 ? `${t('form.noPlaces')} ` : null}
        <Link to={paths.places.getHref()}>
          {t(places.length === 0 ? 'form.noPlacesLink' : 'form.addPlace')}
        </Link>
      </p>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/** A unit at the end of a number field, and the word a screen reader says for it. */
const UNIT = {
  km: { text: 'form.units.km', name: 'form.units.km' },
  minutes: { text: 'form.units.minutes', name: 'form.units.minutes' },
  vnd: { text: 'form.units.vnd', name: 'form.units.vndName' },
} as const;

interface NumberFieldProps extends FieldProps {
  unit: keyof typeof UNIT;
  hint?: string | null;
  onBlur?: () => void;
}

/**
 * A whole number field with its unit inside its end. The unit is hidden from screen readers, so the field names it:
 * "Quãng đường, km" (ADM-ROUT02.9), an aria-label that reads the same in every browser.
 */
export function NumberField({
  id,
  label,
  value,
  error,
  onChange,
  onBlur,
  unit,
  hint = null,
}: NumberFieldProps) {
  const { t } = useTranslation(NS);
  const hintId = `${id}-hint`;
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="field__control">
        <input
          id={id}
          className="input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={t('form.withUnit', { field: label, unit: t(UNIT[unit].name) })}
          value={value}
          aria-invalid={error !== undefined || undefined}
          aria-describedby={describedBy(
            hint !== null && hintId,
            error !== undefined && `${id}-error`,
          )}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
        />
        <span className="field__suffix" aria-hidden="true">
          {t(UNIT[unit].text)}
        </span>
      </div>
      {hint !== null ? (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      ) : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/** ADM-ROUT02.10, ADM-TRIP02.8: the duration in minutes, with how the web shows it, "Web hiện ≈ 3 giờ". */
export function DurationField(props: FieldProps) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const read = readWholeNumber(props.value);
  const hint =
    read.status === 'valid' && read.value > 0
      ? t('form.durationOnWeb', { duration: formatDuration(read.value, locale) })
      : null;
  return <NumberField {...props} unit="minutes" hint={hint} />;
}

interface PriceFieldProps extends Omit<FieldProps, 'label'> {
  vehicleType: VehicleType;
  onBlur: () => void;
}

/** ADM-ROUT02.11, .12, ADM-TRIP02.9, .10: the price of a car; an empty one leaves the car off the web. */
export function PriceField({ vehicleType, ...props }: PriceFieldProps) {
  const { t } = useTranslation(NS);
  return (
    <NumberField
      {...props}
      label={t(`form.price.${vehicleType}`)}
      unit="vnd"
      hint={t('form.priceHint')}
    />
  );
}

interface VisibleSwitchProps {
  id: string;
  /** What hidden means, for a route or for a tour. */
  hint: string;
  isVisible: boolean;
  error: string | undefined;
  onChange: (isVisible: boolean) => void;
}

/** ADM-ROUT02.13, ADM-TRIP02.11: the switch "Hiện trên web", with its error under it. */
export function VisibleSwitch({ id, hint, isVisible, error, onChange }: VisibleSwitchProps) {
  const { t } = useTranslation(NS);
  const labelId = useId();
  const hintId = useId();
  return (
    <>
      <div className={styles['switchRow']}>
        <div className={styles['switchText']}>
          <span id={labelId} className="field__label">
            {t('form.isVisible')}
          </span>
          <p id={hintId} className="field__hint">
            {hint}
          </p>
        </div>
        <button
          id={id}
          type="button"
          role="switch"
          className="switch"
          aria-checked={isVisible}
          aria-labelledby={labelId}
          aria-describedby={describedBy(hintId, error !== undefined && `${id}-error`)}
          onClick={() => onChange(!isVisible)}
        >
          <span className="switch__knob" />
        </button>
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </>
  );
}

interface LineButtonProps {
  id?: string;
  label: string;
  icon: 'arrowUp' | 'arrowDown' | 'x';
  disabled: boolean;
  onClick: () => void;
}

// ADM-ROUT02.15 as ADM-ROUT01.7: a .icon-btn--sm named after its line; aria-disabled, not disabled, so the focus stays
// on the button of a line that just reached the top or the bottom. A line of an itinerary has the same (ADM-TRIP02.14).
export function LineButton({ id, label, icon, disabled, onClick }: LineButtonProps) {
  return (
    <button
      id={id}
      type="button"
      className={`icon-btn icon-btn--sm ${styles['stopButton'] ?? ''}`}
      aria-label={label}
      aria-disabled={disabled ? true : undefined}
      onClick={disabled ? undefined : onClick}
    >
      <Icon name={icon} className="icon-btn__icon" />
    </button>
  );
}
