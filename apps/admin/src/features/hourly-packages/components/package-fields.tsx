import { useTranslation } from 'react-i18next';

import { type VehicleType, VEHICLE_TYPES } from '@/features/routes/api/routes';
import { FieldError, LineButton } from '@/features/routes/components/route-field-parts';
import { describedBy } from '@/features/routes/components/use-route-field-text';
import { MOVE } from '@/hooks/use-ordered-list';

import {
  type PackageField,
  type PackageValues,
  PRICE_PARTS,
  type PricePart,
} from '../model/package-form-rules';
import styles from './package-table.module.css';
import { type PackageFormModel } from './use-package-form';
import { usePackageText } from './use-package-text';

const NS = 'hourly-packages';

interface PackageFieldsProps {
  form: PackageFormModel;
  one: PackageValues;
  index: number;
}

// ADM-TRIP03.6: a package, an li with its number, its hours (.7), its km (.8), Up, Down (.11) and Remove (.12); then its
// name on the web (.13) and the prices of each car (.9, .10).
export function PackageFields({ form, one, index }: PackageFieldsProps) {
  const { t } = useTranslation(NS);
  const text = usePackageText();
  const number = index + 1;
  const name = text.nameOf(one, index);

  return (
    <li className={styles['package']}>
      <div className={styles['head']}>
        <h3 className={styles['number']}>
          {/* The number alone from 761px, "Gói 1" below; a screen reader reads "Gói 1" at every width. */}
          <span className={styles['numberShort']} aria-hidden="true">
            {number}
          </span>
          <span className={styles['numberFull']}>{t('package.title', { number })}</span>
        </h3>
        {(['hours', 'kmLimit'] as const).map((field) => (
          <PackageInput
            key={field}
            form={form}
            field={`packages[${index}].${field}`}
            label={t(`fields.${field}`)}
            name={t('fields.ofPackage', { field: t(`fields.${field}`), number })}
            unit={t(`units.${field}`)}
            value={one[field]}
            className={styles[field]}
            onChange={(value) => form.setText(index, field, value)}
          />
        ))}
        <div className={styles['actions']}>
          <LineButton
            id={form.idOf(`packages[${index}].up`)}
            label={t('package.up', { name })}
            icon="arrowUp"
            disabled={index === 0}
            onClick={() => form.move(index, MOVE.up)}
          />
          <LineButton
            id={form.idOf(`packages[${index}].down`)}
            label={t('package.down', { name })}
            icon="arrowDown"
            disabled={index === form.packages.length - 1}
            onClick={() => form.move(index, MOVE.down)}
          />
          <LineButton
            label={t('package.remove', { name })}
            icon="x"
            disabled={false}
            onClick={() => form.remove(index)}
          />
        </div>
      </div>

      <div className={styles['body']}>
        <p className={styles['onWeb']}>{text.onWebOf(one)}</p>
        {VEHICLE_TYPES.map((vehicleType) => (
          <CarPrices
            key={vehicleType}
            form={form}
            one={one}
            index={index}
            vehicleType={vehicleType}
          />
        ))}
      </div>
    </li>
  );
}

// ADM-TRIP03.9, .10: the package price of a car and its two extra prices, each of which may be empty.
function CarPrices({
  form,
  one,
  index,
  vehicleType,
}: PackageFieldsProps & { vehicleType: VehicleType }) {
  const { t } = useTranslation(NS);
  const labelId = `${form.idOf(`packages[${index}].prices.${vehicleType}.vnd`)}-car`;
  const car = t(`cars.${vehicleType}`);

  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className={styles['car']}>
        {car}
      </p>
      <div className={styles['prices']}>
        {PRICE_PARTS.map((part: PricePart) => (
          <PackageInput
            key={part}
            form={form}
            field={`packages[${index}].prices.${vehicleType}.${part}`}
            label={t(`fields.${part}`)}
            name={t('fields.ofCar', { field: t(`fields.${part}`), car, number: index + 1 })}
            unit={t(`units.${part}`)}
            value={one.prices[vehicleType][part]}
            className={styles['price']}
            onChange={(value) => form.setPrice(index, vehicleType, part, value)}
            onBlur={() => form.formatPrice(index, vehicleType, part)}
          />
        ))}
      </div>
    </div>
  );
}

interface PackageInputProps {
  form: PackageFormModel;
  field: PackageField;
  label: string;
  /** What a screen reader reads: the label with the package, and the car, it belongs to. */
  name: string;
  unit: string;
  value: string;
  className: string | undefined;
  onChange: (value: string) => void;
  onBlur?: () => void;
}

/** A whole number field with its unit inside its end and its own error under it. */
function PackageInput({
  form,
  field,
  label,
  name,
  unit,
  value,
  className,
  onChange,
  onBlur,
}: PackageInputProps) {
  const text = usePackageText();
  const id = form.idOf(field);
  const error = form.errorOf(field);

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className={`field__control ${className ?? ''}`}>
        <input
          id={id}
          className="input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={name}
          value={value}
          aria-invalid={error !== undefined || undefined}
          aria-describedby={describedBy(error !== undefined && `${id}-error`)}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
        />
        <span className="field__suffix" aria-hidden="true">
          {unit}
        </span>
      </div>
      <FieldError id={`${id}-error`} message={error && text.messageOf(error)} />
    </div>
  );
}
