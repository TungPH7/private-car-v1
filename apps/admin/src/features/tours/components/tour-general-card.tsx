import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { VEHICLE_TYPES } from '@/features/routes/api/routes';
import {
  DurationField,
  PlaceField,
  type PlaceOption,
  PriceField,
  VisibleSwitch,
} from '@/features/routes/components/route-field-parts';
import routeStyles from '@/features/routes/components/route-form.module.css';
import { type TourField } from '@/features/tours/model/tour-form-schema';

import { useTourFieldText } from './use-tour-field-text';
import { type TourFormModel } from './use-tour-form';

interface TourGeneralCardProps {
  form: TourFormModel;
  places: readonly PlaceOption[];
}

// ADM-TRIP02.6–.11: the card "Thông tin chung", a grid of two columns from 761px (departure city | duration, 4 seats |
// 7 seats) and one below, then the switch "Hiện trên web" with its error under it.
export function TourGeneralCard({ form, places }: TourGeneralCardProps) {
  const { t } = useTranslation('tours');
  const text = useTourFieldText(form.values.itinerary, form.image.error);
  const titleId = useId();

  /** The id of a field and its error, in words. */
  function partsOf(field: TourField) {
    const error = form.errorOf(field);
    return {
      id: form.idOf(field),
      error: error ? text.messageOf({ field, locale: null, error }) : undefined,
    };
  }

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card__head">
        <h2 id={titleId} className="card__title">
          {t('form.general')}
        </h2>
      </div>
      <div className={routeStyles['grid']}>
        <PlaceField
          {...partsOf('startPlaceId')}
          label={t('form.start')}
          places={places}
          value={form.values.startPlaceId}
          onChange={(value) => form.setGeneral('startPlaceId', value)}
        />
        <DurationField
          {...partsOf('durationMinutes')}
          label={t('form.duration')}
          value={form.values.durationMinutes}
          onChange={(value) => form.setGeneral('durationMinutes', value)}
        />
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
