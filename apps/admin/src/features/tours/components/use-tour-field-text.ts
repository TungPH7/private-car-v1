import { useTranslation } from 'react-i18next';

import { useImageText } from '@/features/images/components/use-image-text';
import { type ImageErrorCode } from '@/features/images/model/image-file-rules';
import { PART_LABEL } from '@/features/routes/components/use-route-field-text';
import {
  COVER_IMAGE_FIELD,
  ROUTE_LIMITS,
  TRANSLATION_PARTS,
  type TranslationPart,
} from '@/features/routes/model/route-form-schema';
import {
  type ItineraryRow,
  readTime,
  TOUR_ERROR,
  TOUR_LIMITS,
  type TourErrorCode,
  type TourField,
  type TourFieldError,
} from '@/features/tours/model/tour-form-schema';

const ITEM_FIELD = /^itinerary\[(\d+)\]/;
const ITEM_TEXT_FIELD = /^itinerary\[(\d+)\]\.texts\.[a-z]{2}$/;

/** The part of a language a field is, such as the slug, or undefined for a field outside the tabs. */
function partOf(field: TourField | null): TranslationPart | undefined {
  if (!field?.startsWith('translations.')) return undefined;
  const part = field.split('.').at(-1);
  return TRANSLATION_PARTS.find((candidate) => candidate === part);
}

/** The bounds a message of an error names, such as the 120 characters of a name. */
function boundsOf(error: TourErrorCode, field: TourField | null): { min?: number; max?: number } {
  switch (error) {
    case TOUR_ERROR.durationRequired:
    case TOUR_ERROR.durationOutOfRange:
      return TOUR_LIMITS.durationMinutes;
    case TOUR_ERROR.priceOutOfRange:
      return TOUR_LIMITS.priceVnd;
    case TOUR_ERROR.tooManyItems:
      return { max: TOUR_LIMITS.items };
    case TOUR_ERROR.tooManyLines:
      return { max: ROUTE_LIMITS.lines };
    case TOUR_ERROR.lineTooLong:
      return { max: ROUTE_LIMITS.line };
    case TOUR_ERROR.tooLong: {
      const part = partOf(field);
      if (part === undefined) return { max: TOUR_LIMITS.itemText };
      return part === 'included' || part === 'excluded' ? {} : { max: ROUTE_LIMITS[part] };
    }
    default:
      return {};
  }
}

/**
 * The words of the fields of the tour form and of their errors, in the language of the admin. The words a tour shares
 * with a route, such as "Slug" or the summary of the errors, are those of the routes namespace.
 */
export function useTourFieldText(
  itinerary: readonly ItineraryRow[],
  imageError: ImageErrorCode | null,
) {
  const { t } = useTranslation('tours');
  const { t: tRoute } = useTranslation('routes');
  const imageText = useImageText();

  /** ADM-TRIP02.24: "Dòng 3 · 12:00", or "Dòng 3" while the line has no time. */
  function itemTextLabel(index: number): string {
    const time = readTime(itinerary[index]?.time ?? '');
    const number = index + 1;
    return time.status === 'valid'
      ? t('itinerary.textLabelWithTime', { number, time: time.value })
      : t('itinerary.textLabel', { number });
  }

  function partLabel(part: TranslationPart): string {
    return part === 'name' ? t('form.name') : tRoute(PART_LABEL[part]);
  }

  /** The name of a field, as its label and the error summary say it. */
  function labelOf(field: TourField): string {
    switch (field) {
      case 'startPlaceId':
        return t('form.start');
      case 'durationMinutes':
        return t('form.duration');
      case 'prices.seat-4':
      case 'prices.seat-7':
        return tRoute(`form.price.${field === 'prices.seat-4' ? 'seat-4' : 'seat-7'}`);
      case 'isVisible':
        return t('form.isVisible');
      case COVER_IMAGE_FIELD:
        return t('form.cover');
      case 'itinerary':
        return t('itinerary.title');
      default: {
        const itemText = ITEM_TEXT_FIELD.exec(field);
        if (itemText) return itemTextLabel(Number(itemText[1]));
        const item = ITEM_FIELD.exec(field);
        if (item) return t('itinerary.line', { number: Number(item[1]) + 1 });
        return partLabel(partOf(field) ?? 'name');
      }
    }
  }

  /** What is wrong with a field; the cover says what its own field says. */
  function messageOf(error: TourFieldError): string {
    if (error.error === TOUR_ERROR.image && imageError !== null)
      return imageText.errorOf(imageError);
    return t(`fieldErrors.${error.error}`, boundsOf(error.error, error.field));
  }

  /** The line of an error in the summary: "Tiếng Việt, Dòng 3: …", "Lịch trình, dòng 2: …", or the message alone. */
  function summaryOf(error: TourFieldError): string {
    const message = messageOf(error);
    if (error.field === null) return message;
    const field = labelOf(error.field);
    if (error.locale === null) return tRoute('summary.field', { field, message });
    const language = tRoute(`languages.${error.locale}`);
    return tRoute('summary.item', { language, field, message });
  }

  return { labelOf, partLabel, messageOf, summaryOf };
}
