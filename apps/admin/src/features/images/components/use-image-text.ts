import { useTranslation } from 'react-i18next';

import { type ImageErrorCode, MAX_IMAGE_BYTES } from '@/features/images/model/image-file-rules';

/** The long side the field suggests, and the one the api scales an image down to (NFR13, section "Ảnh" of the plan). */
const SUGGESTED_LONG_SIDE_PX = 3000;
const NORMALIZED_LONG_SIDE_PX = 2048;
const BYTES_PER_MB = 1024 * 1024;

/** The numbers the words of an image field name, each formatted in the language of the admin. */
const LIMITS = {
  mb: MAX_IMAGE_BYTES / BYTES_PER_MB,
  suggested: SUGGESTED_LONG_SIDE_PX,
  normalized: NORMALIZED_LONG_SIDE_PX,
} as const;

/** The words of an image field (NFR13): its line of limits, and what each error says, in the language of the admin. */
export function useImageText() {
  const { t } = useTranslation();
  return {
    hint: t('imageUpload.hint', LIMITS),
    errorOf: (error: ImageErrorCode) => t(`imageUpload.errors.${error}`, LIMITS),
  };
}
