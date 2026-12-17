import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { ROUTE_LIMITS, type RouteField } from '@/features/routes/model/route-form-schema';

import styles from './route-form.module.css';
import { FieldError, type PlaceOption, PlaceSelect } from './route-field-parts';
import { describedBy, useRouteFieldText } from './use-route-field-text';
import { type RouteFormModel } from './use-route-form';

const NS = 'routes';

interface RouteStopsProps {
  form: RouteFormModel;
  places: readonly PlaceOption[];
}

// ADM-ROUT02.15: the card "Điểm dừng", an ol of the stops in the order of the trip; each row its number, the select of
// its place, Up, Down and Remove; then "Thêm điểm dừng". Nothing is saved until Save, so Remove asks nothing. The order
// here is the order on the route page (AC19).
export function RouteStops({ form, places }: RouteStopsProps) {
  const { t } = useTranslation(NS);
  const text = useRouteFieldText(form.image.error);
  const titleId = useId();
  const hintId = useId();
  const { stops } = form.values;
  const isFull = stops.length >= ROUTE_LIMITS.stops;
  const listError = form.errorOf('stopPlaceIds');
  const addId = form.idOf('addStop');
  const listErrorId = `${form.idOf('stopPlaceIds')}-error`;

  /** The name of the place of a row, or "Điểm dừng 2" while it has none, for the names of its buttons. */
  const nameOf = (placeId: string, index: number) =>
    places.find((place) => place.id === placeId)?.name ??
    t('form.stopNumber', { number: index + 1 });

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card__head">
        <div>
          <h2 id={titleId} className="card__title">
            {t('form.stops')}
          </h2>
          <p id={hintId} className="card__desc">
            {t('form.stopsHint')}
          </p>
        </div>
      </div>

      {stops.length === 0 ? (
        <p className={styles['muted']}>{t('form.stopsEmpty')}</p>
      ) : (
        <ol className={styles['stops']} aria-labelledby={titleId} aria-describedby={hintId}>
          {stops.map((stop, index) => {
            const field: RouteField = `stopPlaceIds[${index}]`;
            const id = form.idOf(field);
            const errorCode = form.errorOf(field);
            const error = errorCode
              ? text.messageOf({ field, locale: null, error: errorCode })
              : undefined;
            const name = nameOf(stop.placeId, index);
            return (
              <li key={stop.key} className={styles['stop']}>
                <span className={styles['stopNumber']} aria-hidden="true">
                  {index + 1}
                </span>
                <div className={styles['stopField']}>
                  <label className="visually-hidden" htmlFor={id}>
                    {t('form.stopNumber', { number: index + 1 })}
                  </label>
                  <PlaceSelect
                    id={id}
                    places={places}
                    value={stop.placeId}
                    aria-invalid={error !== undefined || undefined}
                    aria-describedby={describedBy(error !== undefined && `${id}-error`)}
                    onChange={(event) => form.setStop(index, event.target.value)}
                  />
                  <FieldError id={`${id}-error`} message={error} />
                </div>
                <div className={styles['stopActions']}>
                  <StopButton
                    id={form.stopButtonId(index, -1)}
                    label={t('form.moveStopUp', { name })}
                    icon="arrowUp"
                    disabled={index === 0}
                    onClick={() => form.moveStop(index, -1)}
                  />
                  <StopButton
                    id={form.stopButtonId(index, 1)}
                    label={t('form.moveStopDown', { name })}
                    icon="arrowDown"
                    disabled={index === stops.length - 1}
                    onClick={() => form.moveStop(index, 1)}
                  />
                  <StopButton
                    label={t('form.removeStop', { name })}
                    icon="x"
                    disabled={false}
                    onClick={() => form.removeStop(index)}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className={styles['addStop']}>
        {/* aria-disabled, not disabled: the button keeps its focus once the last stop it may add is there. */}
        <button
          id={addId}
          type="button"
          className="btn"
          aria-disabled={isFull ? true : undefined}
          aria-describedby={describedBy(isFull && `${addId}-full`, listError && listErrorId)}
          onClick={isFull ? undefined : form.addStop}
        >
          <Icon name="plus" className="btn__icon" />
          {t('form.addStop')}
        </button>
        {isFull ? (
          <p id={`${addId}-full`} className="field__hint">
            {t('form.stopsFull', { max: ROUTE_LIMITS.stops })}
          </p>
        ) : null}
      </div>
      <FieldError
        id={listErrorId}
        message={
          listError
            ? text.messageOf({ field: 'stopPlaceIds', locale: null, error: listError })
            : undefined
        }
      />
    </section>
  );
}

interface StopButtonProps {
  id?: string;
  label: string;
  icon: 'arrowUp' | 'arrowDown' | 'x';
  disabled: boolean;
  onClick: () => void;
}

// ADM-ROUT02.15 as ADM-ROUT01.7: a .icon-btn--sm named after the place; aria-disabled, not disabled, so the focus stays
// on the button of a stop that just reached the top or the bottom.
function StopButton({ id, label, icon, disabled, onClick }: StopButtonProps) {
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
