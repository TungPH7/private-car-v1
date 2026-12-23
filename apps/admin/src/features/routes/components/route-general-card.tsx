import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { VEHICLE_TYPES } from '@/features/routes/api/routes';
import { type RouteField } from '@/features/routes/model/route-form-schema';

import styles from './route-form.module.css';
import {
  DurationField,
  NumberField,
  PlaceField,
  type PlaceOption,
  PriceField,
  VisibleSwitch,
} from './route-field-parts';
import { useRouteFieldText } from './use-route-field-text';
import { type GeneralTextField, type RouteFormModel } from './use-route-form';

interface RouteGeneralCardProps {
  form: RouteFormModel;
  places: readonly PlaceOption[];
}

// ADM-ROUT02.6–.13: the card "Thông tin chung", a grid of two columns from 761px (origin | destination, km | minutes,
// 4 seats | 7 seats) and one below, then the switch "Hiện trên web" with its error under it.
export function RouteGeneralCard({ form, places }: RouteGeneralCardProps) {
  const { t } = useTranslation('routes');
  const text = useRouteFieldText(form.image.error);
  const titleId = useId();

  /** The id of a field and its error, in words. */
  function partsOf(field: RouteField) {
    const error = form.errorOf(field);
    return {
      id: form.idOf(field),
      error: error ? text.messageOf({ field, locale: null, error }) : undefined,
    };
  }

  function generalField(field: GeneralTextField) {
    return {
      ...partsOf(field),
      label: text.labelOf(field),
      value: form.values[field],
      onChange: (value: string) => form.setGeneral(field, value),
    };
  }

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card__head">
        <h2 id={titleId} className="card__title">
          {t('form.general')}
        </h2>
      </div>
      <div className={styles['grid']}>
        <PlaceField {...generalField('originPlaceId')} places={places} />
        <PlaceField {...generalField('destinationPlaceId')} places={places} />
        <NumberField {...generalField('distanceKm')} unit="km" />
        <DurationField {...generalField('durationMinutes')} />
        {VEHICLE_TYPES.map((vehicleType) => (
          <PriceField
            key={vehicleType}
            {...partsOf(`prices.${vehicleType}`)}
            vehicleType={vehicleType}
            value={form.values.prices[vehicleType]}
            onChange={(value) => form.setPrice(vehicleType, value)}
            onBlur={() => form.formatPrice(vehicleType)}
          />
        ))}
      </div>
      <VisibleSwitch
        {...partsOf('isVisible')}
        hint={t('form.isVisibleHint')}
        isVisible={form.values.isVisible}
        onChange={form.setVisible}
      />
    </section>
  );
}
