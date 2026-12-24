import { useTranslation } from 'react-i18next';

import {
  PACKAGE_ERROR,
  PACKAGE_LIMITS,
  type PackageErrorCode,
  type PackageFieldError,
  type PackageValues,
  PRICE_PARTS,
  readPackageName,
} from '../model/package-form-rules';

/** The bounds a message of an error names, such as 1 to 24 for the hours. */
function boundsOf(error: PackageErrorCode): { min: number; max: number } | undefined {
  switch (error) {
    case PACKAGE_ERROR.hours:
      return PACKAGE_LIMITS.hours;
    case PACKAGE_ERROR.kmLimit:
      return PACKAGE_LIMITS.kmLimit;
    case PACKAGE_ERROR.priceOutOfRange:
      return PACKAGE_LIMITS.priceVnd;
    default:
      return undefined;
  }
}

/** The words of the packages, of their fields and of their errors, in the language of the admin. */
export function usePackageText() {
  const { t } = useTranslation('hourly-packages');

  /** "4 giờ, 50 km", or the number of the package while its hours or its km are not right (ADM-TRIP03.11, .12). */
  function nameOf(one: PackageValues, index: number): string {
    const name = readPackageName(one);
    return name === null
      ? String(index + 1)
      : t('package.name', { count: name.hours, km: name.km });
  }

  /** ADM-TRIP03.13: "Web hiện: 4 giờ · tối đa 50 km", or null while the hours or the km are not right. */
  function onWebOf(one: PackageValues): string | null {
    const name = readPackageName(one);
    return name === null ? null : t('package.onWeb', { count: name.hours, km: name.km });
  }

  function messageOf(error: PackageErrorCode): string {
    return t(`fieldErrors.${error}`, { ...boundsOf(error) });
  }

  /** ADM-TRIP03.4: "Gói 2, Xe 7 chỗ, Giá mỗi giờ vượt: …", or the message alone for a field the form does not show. */
  function summaryOf({ field, error }: PackageFieldError): string {
    const message = messageOf(error);
    if (field === null) return message;
    const number = Number.parseInt(field.slice('packages['.length), 10) + 1;
    const part = PRICE_PARTS.find((candidate) => field.endsWith(`.${candidate}`));
    if (part === undefined) {
      const name = field.endsWith('.hours') ? 'hours' : 'kmLimit';
      return t('summary.package', { number, field: t(`fields.${name}`), message });
    }
    const car = t(field.includes('.seat-4.') ? 'cars.seat-4' : 'cars.seat-7');
    return t('summary.price', { number, car, field: t(`fields.${part}`), message });
  }

  return { nameOf, onWebOf, messageOf, summaryOf };
}
