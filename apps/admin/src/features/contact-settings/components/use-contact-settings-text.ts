import { useTranslation } from 'react-i18next';

import { useImageText } from '@/features/images/components/use-image-text';
import { type ImageErrorCode } from '@/features/images/model/image-file-rules';

import {
  channelOf,
  CONTACT_ERROR,
  CONTACT_LIMITS,
  type ContactErrorCode,
  type ContactField,
  type ContactFieldError,
  QR_FIELD,
} from '../model/contact-settings-rules';

const NS = 'contact-settings';

/** The limit a message of an error names, such as the 300 characters of an opening message. */
const LIMIT_OF: Partial<Record<ContactErrorCode, number>> = {
  [CONTACT_ERROR.messageTooLong]: CONTACT_LIMITS.message,
  [CONTACT_ERROR.addressTooLong]: CONTACT_LIMITS.address,
};

/** The words of the errors of the form, in the language of the admin. */
export function useContactSettingsText(imageError: ImageErrorCode | null) {
  const { t } = useTranslation([NS, 'routes']);
  const imageText = useImageText();

  /** What is wrong with a field; the image says what its own field says. */
  function messageOf({ field, error }: ContactFieldError): string {
    if (field === QR_FIELD && imageError !== null) return imageText.errorOf(imageError);
    return t(`fieldErrors.${error}`, { max: LIMIT_OF[error] ?? 0 });
  }

  function labelOf(field: ContactField): string {
    const channel = channelOf(field);
    if (channel !== null) return t(`channels.names.${channel}`);
    if (field === QR_FIELD) return t('qr.label');
    return t(field === 'address' ? 'address.address' : 'address.map');
  }

  /** The line of an error in the summary: "Zalo: …", "Tiếng Nhật, Tin nhắn: …", or the message alone. */
  function summaryOf(error: ContactFieldError): string {
    const { field, locale } = error;
    const message = messageOf(error);
    if (field === null) return message;
    if (locale !== null)
      return t('summary.message', {
        language: t(`languages.${locale}`, { ns: 'routes' }),
        message,
      });
    if (field === 'replyHours.from') return t('summary.hours', { end: t('address.from'), message });
    if (field === 'replyHours.to') return t('summary.hours', { end: t('address.to'), message });
    return t('summary.field', { field: labelOf(field), message });
  }

  return { messageOf, summaryOf };
}

export type ContactSettingsText = ReturnType<typeof useContactSettingsText>;
