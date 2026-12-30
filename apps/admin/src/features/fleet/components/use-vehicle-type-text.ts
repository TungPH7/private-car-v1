import { useTranslation } from 'react-i18next';

import { useImageText } from '@/features/images/components/use-image-text';
import { type ImageErrorCode } from '@/features/images/model/image-file-rules';

import {
  BAG_FIELDS,
  BAGS_RANGE,
  IMAGE_FIELD,
  MODEL_MAX,
  VEHICLE_TYPE_ERROR,
  type VehicleTypeFieldError,
} from '../model/vehicle-type-rules';

/** The words of the errors of the form of a vehicle type, in the language of the admin. */
export function useVehicleTypeText(imageError: ImageErrorCode | null) {
  const { t } = useTranslation(['fleet', 'routes']);
  const imageText = useImageText();

  /** What is wrong with a field; the photo says what its own field says. */
  function messageOf({ field, error }: VehicleTypeFieldError): string {
    if (field === IMAGE_FIELD && imageError !== null) return imageText.errorOf(imageError);
    const limits = error === VEHICLE_TYPE_ERROR.modelTooLong ? { max: MODEL_MAX } : BAGS_RANGE;
    return t(`fieldErrors.${error}`, limits);
  }

  /** The line of an error in the summary: "Tiếng Anh, Mẫu xe: …", "Vali lớn: …", "Ảnh xe: …", or the message alone. */
  function summaryOf(error: VehicleTypeFieldError): string {
    const message = messageOf(error);
    const { field, locale } = error;
    if (field === null) return message;
    if (locale !== null)
      return t('summary.item', {
        language: t(`languages.${locale}`, { ns: 'routes' }),
        field: t('modelCard.model'),
        message,
      });
    const bagField = BAG_FIELDS.find((one) => one === field);
    return t('summary.field', {
      field: bagField === undefined ? t('imageCard.title') : t(`capacityCard.${bagField}`),
      message,
    });
  }

  return { messageOf, summaryOf };
}
