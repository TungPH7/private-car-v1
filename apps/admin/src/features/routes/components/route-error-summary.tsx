import { type MouseEvent, type RefObject } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';

/** An error of a field of a form, or of none the form shows. */
interface FormError {
  field: string | null;
}

interface RouteErrorSummaryProps<T extends FormError> {
  errors: readonly T[];
  summaryRef: RefObject<HTMLDivElement | null>;
  /** The line of each error, as useRouteFieldText or useTourFieldText words it. */
  lineOf: (error: T) => string;
  /** The id of the wrong field, which its link points to. */
  idOf: (field: NonNullable<T['field']>) => string;
  onGo: (error: T) => void;
}

// ADM-ROUT02.5: "Có 2 lỗi, chưa lưu." then a link per wrong field, such as "Giá xe 4 chỗ: Nhập giá từ 1.000 đến
// 100.000.000 ₫." or "Tiếng Việt, Slug: Slug này đã có ở tuyến khác."; a link opens the tab of its field and focuses it.
// The focus comes here when a save cannot go. An error of a field the form does not show is a line with no link. The
// form of a tour has the same summary (ADM-TRIP02.5).
export function RouteErrorSummary<T extends FormError>({
  errors,
  summaryRef,
  lineOf,
  idOf,
  onGo,
}: RouteErrorSummaryProps<T>) {
  const { t } = useTranslation('routes');

  return (
    <div ref={summaryRef} className="alert alert-summary" role="alert" tabIndex={-1}>
      <p className="alert-summary__title">
        <Icon name="alertCircle" className="alert__icon" />
        {t('summary.title', { count: errors.length })}
      </p>
      <ul className="alert-summary__list">
        {errors.map((error, index) => {
          const line = lineOf(error);
          const field: T['field'] = error.field;
          if (field === null) return <li key={`invalid-${String(index)}`}>{line}</li>;
          const go = (event: MouseEvent<HTMLAnchorElement>) => {
            event.preventDefault();
            onGo(error);
          };
          return (
            <li key={field}>
              <a href={`#${idOf(field)}`} onClick={go}>
                {line}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
