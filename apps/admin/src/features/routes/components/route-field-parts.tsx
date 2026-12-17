import { type ComponentProps } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';

/** A place a select of the route form offers, named in the language of the admin. */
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
  const { t } = useTranslation('routes');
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
