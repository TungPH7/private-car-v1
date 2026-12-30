import { useTranslation } from 'react-i18next';

import { useImageText } from '@/features/images/components/use-image-text';
import { type ImageErrorCode } from '@/features/images/model/image-file-rules';

import {
  DRIVER_ERROR,
  DRIVER_LIMITS,
  DRIVER_TEXT_PARTS,
  type DriverErrorCode,
  type DriverField,
  type DriverFieldError,
  FIRST_DRIVING_YEAR,
  PHOTO_FIELD,
} from '../model/driver-rules';

interface DriverTextOptions {
  /** Why the photo field refused a file, or null. */
  imageError: ImageErrorCode | null;
  /** The latest first year of driving. */
  lastYear: number;
}

/** The words of the fields of the form of a driver and of their errors, in the language of the admin. */
export function useDriverText({ imageError, lastYear }: DriverTextOptions) {
  const { t } = useTranslation(['fleet', 'routes']);
  const imageText = useImageText();

  /** The bounds the message of an error names. */
  function boundsOf(error: DriverErrorCode): { min?: string; max?: string | number } {
    switch (error) {
      case DRIVER_ERROR.firstNameTooLong:
        return { max: DRIVER_LIMITS.firstName };
      case DRIVER_ERROR.highlightTooLong:
        return { max: DRIVER_LIMITS.highlight };
      case DRIVER_ERROR.introductionTooLong:
        return { max: DRIVER_LIMITS.introduction };
      case DRIVER_ERROR.yearOutOfRange:
        // Years, not amounts: no separator between their digits.
        return { min: String(FIRST_DRIVING_YEAR), max: String(lastYear) };
      default:
        return {};
    }
  }

  /** The name of a field, as the error summary says it. */
  function labelOf(field: DriverField): string {
    switch (field) {
      case PHOTO_FIELD:
        return t('driverForm.photo');
      case 'firstName':
        return t('driverForm.firstName');
      case 'drivingSince':
        return t('driverForm.drivingSince');
      case 'homePlace':
        return t('driverForm.homePlace');
      case 'languages':
        return t('driverForm.languages');
      case 'hasConsent':
        return t('driverForm.consentName');
      default: {
        const part = DRIVER_TEXT_PARTS.find((one) => field.endsWith(`.${one}`)) ?? 'highlight';
        return t(`driverForm.parts.${part}`);
      }
    }
  }

  /** What is wrong with a field; the photo says what its own field says. */
  function messageOf({ error }: DriverFieldError): string {
    if (error === DRIVER_ERROR.image && imageError !== null) return imageText.errorOf(imageError);
    return t(`driverErrors.${error}`, boundsOf(error));
  }

  /** The line of an error in the summary: "Tiếng Anh, Câu nổi bật: …", "Sống ở: …", or the message alone. */
  function summaryOf(error: DriverFieldError): string {
    const message = messageOf(error);
    if (error.field === null) return message;
    const field = labelOf(error.field);
    if (error.locale === null) return t('summary.field', { field, message });
    return t('summary.item', {
      language: t(`languages.${error.locale}`, { ns: 'routes' }),
      field,
      message,
    });
  }

  return { messageOf, summaryOf };
}

export type DriverText = ReturnType<typeof useDriverText>;
