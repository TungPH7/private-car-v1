import { useTranslation } from 'react-i18next';

import { useImageText } from '@/features/images/components/use-image-text';
import {
  COVER_IMAGE_FIELD,
  ROUTE_ERROR,
  ROUTE_LIMITS,
  type RouteErrorCode,
  type RouteField,
  type RouteFieldError,
  TRANSLATION_PARTS,
  type TranslationPart,
} from '@/features/routes/model/route-form-schema';
import { type ImageErrorCode } from '@/features/images/model/image-file-rules';

const NS = 'routes';

/** The label key of each text field of a language, as the form and its error summary name it. */
export const PART_LABEL = {
  slug: 'form.slug',
  name: 'form.name',
  seoTitle: 'form.seoTitle',
  seoDescription: 'form.seoDescription',
  intro: 'form.intro',
  included: 'form.included',
  excluded: 'form.excluded',
} as const satisfies Record<TranslationPart, string>;

/** The bounds a message of an error names, such as the 120 characters of a name. */
function boundsOf(error: RouteErrorCode, field: RouteField | null): { min?: number; max?: number } {
  switch (error) {
    case ROUTE_ERROR.distanceOutOfRange:
      return ROUTE_LIMITS.distanceKm;
    case ROUTE_ERROR.durationOutOfRange:
      return ROUTE_LIMITS.durationMinutes;
    case ROUTE_ERROR.priceOutOfRange:
      return ROUTE_LIMITS.priceVnd;
    case ROUTE_ERROR.tooManyStops:
      return { max: ROUTE_LIMITS.stops };
    case ROUTE_ERROR.tooManyLines:
      return { max: ROUTE_LIMITS.lines };
    case ROUTE_ERROR.lineTooLong:
      return { max: ROUTE_LIMITS.line };
    case ROUTE_ERROR.tooLong: {
      const part = field?.split('.').at(-1);
      const limited = TRANSLATION_PARTS.find((candidate) => candidate === part);
      return limited && limited !== 'included' && limited !== 'excluded'
        ? { max: ROUTE_LIMITS[limited] }
        : {};
    }
    default:
      return {};
  }
}

const STOP_FIELD = /^stopPlaceIds\[(\d+)\]$/;

/** The words of the fields of the route form and of their errors, in the language of the admin. */
export function useRouteFieldText(imageError: ImageErrorCode | null) {
  const { t } = useTranslation(NS);
  const imageText = useImageText();

  /** The name of a field, as its label and the error summary say it. */
  function labelOf(field: RouteField): string {
    switch (field) {
      case 'originPlaceId':
        return t('form.origin');
      case 'destinationPlaceId':
        return t('form.destination');
      case 'distanceKm':
        return t('form.distance');
      case 'durationMinutes':
        return t('form.duration');
      case 'prices.seat-4':
      case 'prices.seat-7':
        return t(`form.price.${field === 'prices.seat-4' ? 'seat-4' : 'seat-7'}`);
      case 'isVisible':
        return t('form.isVisible');
      case COVER_IMAGE_FIELD:
        return t('form.cover');
      case 'stopPlaceIds':
        return t('form.stops');
      default: {
        const stop = STOP_FIELD.exec(field);
        if (stop) return t('form.stopNumber', { number: Number(stop[1]) + 1 });
        const part = field.split('.').at(-1);
        const found = TRANSLATION_PARTS.find((candidate) => candidate === part) ?? 'name';
        return t(PART_LABEL[found]);
      }
    }
  }

  /** What is wrong with a field; the cover says what its own field says. */
  function messageOf(error: RouteFieldError): string {
    if (error.error === ROUTE_ERROR.image && imageError !== null)
      return imageText.errorOf(imageError);
    return t(`fieldErrors.${error.error}`, boundsOf(error.error, error.field));
  }

  /** The line of an error in the summary: "Tiếng Việt, Slug: …", "Giá xe 4 chỗ: …", or the message alone. */
  function summaryOf(error: RouteFieldError): string {
    const message = messageOf(error);
    if (error.field === null) return message;
    const field = labelOf(error.field);
    if (error.locale === null) return t('summary.field', { field, message });
    return t('summary.item', { language: t(`languages.${error.locale}`), field, message });
  }

  return { labelOf, messageOf, summaryOf };
}

/** The aria-describedby of a field: the ids of its hints and of its error that are in the page, or none. */
export function describedBy(
  ...ids: readonly (string | false | null | undefined)[]
): string | undefined {
  const present = ids.filter((id): id is string => typeof id === 'string' && id !== '');
  return present.length > 0 ? present.join(' ') : undefined;
}
