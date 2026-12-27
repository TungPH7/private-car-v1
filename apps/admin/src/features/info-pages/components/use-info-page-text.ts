import { useTranslation } from 'react-i18next';

import { type ImageErrorCode } from '@/features/images/model/image-file-rules';
import { useImageText } from '@/features/images/components/use-image-text';

import {
  IMAGE_FIELD,
  INFO_PAGE_ERROR,
  INFO_PAGE_LIMITS,
  type InfoPageErrorCode,
  type InfoPageFieldError,
  type InfoPagePart,
} from '../model/info-page-rules';

const LABEL_OF = {
  title: 'form.titleLabel',
  seoDescription: 'form.descriptionLabel',
  body: 'form.bodyLabel',
} as const satisfies Record<InfoPagePart, string>;

/** The limit a message of an error names, such as the 160 characters of a description. */
const LIMIT_OF: Partial<Record<InfoPageErrorCode, number>> = {
  [INFO_PAGE_ERROR.titleTooLong]: INFO_PAGE_LIMITS.title,
  [INFO_PAGE_ERROR.descriptionTooLong]: INFO_PAGE_LIMITS.seoDescription,
  [INFO_PAGE_ERROR.bodyTooLong]: INFO_PAGE_LIMITS.body,
};

/** The words of the fields of an information page and of their errors, in the language of the admin. */
export function useInfoPageText(imageError: ImageErrorCode | null) {
  const { t } = useTranslation(['info-pages', 'routes']);
  const imageText = useImageText();

  const labelOf = (part: InfoPagePart): string => t(LABEL_OF[part]);

  /** What is wrong with a field; the image says what its own field says. */
  function messageOf({ field, error }: InfoPageFieldError): string {
    if (field === IMAGE_FIELD && imageError !== null) return imageText.errorOf(imageError);
    return t(`fieldErrors.${error}`, { max: LIMIT_OF[error] ?? 0 });
  }

  /** The line of an error in the summary: "Tiếng Anh, Nội dung: …", "Ảnh: …", or the message alone. */
  function summaryOf(error: InfoPageFieldError): string {
    const message = messageOf(error);
    if (error.field === null) return message;
    if (error.field === IMAGE_FIELD)
      return t('summary.field', { field: t('imageCard.label'), message });
    const [, locale, part] = error.field.split('.') as [string, typeof error.locale, InfoPagePart];
    return t('summary.item', {
      language: locale ? t(`languages.${locale}`, { ns: 'routes' }) : '',
      field: labelOf(part),
      message,
    });
  }

  return { labelOf, messageOf, summaryOf };
}
