import { Fragment, useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import { VEHICLE_TYPES, type VehicleType } from '@/features/routes/api/routes';
import { readWholeNumber, type RouteField } from '@/features/routes/model/route-form-schema';
import { formatDuration } from '@/lib/i18n/format-route-length';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './route-form.module.css';
import { FieldError, type PlaceOption, PlaceSelect } from './route-field-parts';
import { describedBy, useRouteFieldText } from './use-route-field-text';
import { type GeneralTextField, type RouteFormModel } from './use-route-form';

const NS = 'routes';

interface RouteGeneralCardProps {
  form: RouteFormModel;
  places: readonly PlaceOption[];
}

// ADM-ROUT02.6–.13: the card "Thông tin chung", a grid of two columns from 761px (origin | destination, km | minutes,
// 4 seats | 7 seats) and one below, then the switch "Hiện trên web" with its error under it.
export function RouteGeneralCard({ form, places }: RouteGeneralCardProps) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const text = useRouteFieldText(form.image.error);
  const titleId = useId();
  const visibleLabelId = useId();
  const visibleHintId = useId();

  const errorText = (field: RouteField) => {
    const error = form.errorOf(field);
    return error ? text.messageOf({ field, locale: null, error }) : undefined;
  };

  function placeField(field: 'originPlaceId' | 'destinationPlaceId') {
    const id = form.idOf(field);
    const error = errorText(field);
    return (
      <div className="field">
        <label className="field__label" htmlFor={id}>
          {text.labelOf(field)}
        </label>
        <PlaceSelect
          id={id}
          places={places}
          value={form.values[field]}
          aria-invalid={error !== undefined || undefined}
          aria-describedby={describedBy(error !== undefined && `${id}-error`)}
          onChange={(event) => form.setGeneral(field, event.target.value)}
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

  /**
   * A whole number field with its unit inside its end. The unit is hidden from screen readers, so the field names it:
   * "Quãng đường, km" (ADM-ROUT02.9), an aria-label that reads the same in every browser.
   */
  function numberField(field: GeneralTextField | VehicleType, unit: string, unitName: string) {
    const isPrice = field === 'seat-4' || field === 'seat-7';
    const name: RouteField = isPrice ? `prices.${field}` : field;
    const id = form.idOf(name);
    const error = errorText(name);
    const hintId = `${id}-hint`;
    let hint: string | null = null;
    if (isPrice) hint = t('form.priceHint');
    else if (field === 'durationMinutes') {
      // ADM-ROUT02.10: how the web shows the duration, "Web hiện ≈ 3 giờ".
      const read = readWholeNumber(form.values.durationMinutes);
      if (read.status === 'valid' && read.value > 0)
        hint = t('form.durationOnWeb', { duration: formatDuration(read.value, locale) });
    }
    return (
      <div className="field">
        <label className="field__label" htmlFor={id}>
          {text.labelOf(name)}
        </label>
        <div className="field__control">
          <input
            id={id}
            className="input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-label={t('form.withUnit', { field: text.labelOf(name), unit: unitName })}
            value={isPrice ? form.values.prices[field] : form.values[field]}
            aria-invalid={error !== undefined || undefined}
            aria-describedby={describedBy(
              hint !== null && hintId,
              error !== undefined && `${id}-error`,
            )}
            onChange={(event) =>
              isPrice
                ? form.setPrice(field, event.target.value)
                : form.setGeneral(field, event.target.value)
            }
            onBlur={isPrice ? () => form.formatPrice(field) : undefined}
          />
          <span className="field__suffix" aria-hidden="true">
            {unit}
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

  const visibleId = form.idOf('isVisible');
  const visibleError = errorText('isVisible');

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card__head">
        <h2 id={titleId} className="card__title">
          {t('form.general')}
        </h2>
      </div>
      <div className={styles['grid']}>
        {placeField('originPlaceId')}
        {placeField('destinationPlaceId')}
        {numberField('distanceKm', t('form.units.km'), t('form.units.km'))}
        {numberField('durationMinutes', t('form.units.minutes'), t('form.units.minutes'))}
        {VEHICLE_TYPES.map((vehicleType) => (
          <Fragment key={vehicleType}>
            {numberField(vehicleType, t('form.units.vnd'), t('form.units.vndName'))}
          </Fragment>
        ))}
      </div>

      <div className={styles['switchRow']}>
        <div className={styles['switchText']}>
          <span id={visibleLabelId} className="field__label">
            {t('form.isVisible')}
          </span>
          <p id={visibleHintId} className="field__hint">
            {t('form.isVisibleHint')}
          </p>
        </div>
        <button
          id={visibleId}
          type="button"
          role="switch"
          className="switch"
          aria-checked={form.values.isVisible}
          aria-labelledby={visibleLabelId}
          aria-describedby={describedBy(
            visibleHintId,
            visibleError !== undefined && `${visibleId}-error`,
          )}
          onClick={() => form.setVisible(!form.values.isVisible)}
        >
          <span className="switch__knob" />
        </button>
      </div>
      <FieldError id={`${visibleId}-error`} message={visibleError} />
    </section>
  );
}
