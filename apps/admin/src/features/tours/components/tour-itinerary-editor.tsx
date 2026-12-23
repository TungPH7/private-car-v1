import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import {
  FieldError,
  LineButton,
  type PlaceOption,
  PlaceSelect,
} from '@/features/routes/components/route-field-parts';
import routeStyles from '@/features/routes/components/route-form.module.css';
import { describedBy } from '@/features/routes/components/use-route-field-text';
import { ITINERARY_KIND } from '@/features/tours/api/tours';
import {
  type ItineraryRow,
  TOUR_LIMITS,
  type TourField,
} from '@/features/tours/model/tour-form-schema';
import { MOVE } from '@/hooks/use-ordered-list';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './tour-form.module.css';
import { useTourFieldText } from './use-tour-field-text';
import { type TourFormModel } from './use-tour-form';

const NS = 'tours';
const KINDS = [ITINERARY_KIND.place, ITINERARY_KIND.text] as const;

interface TourItineraryEditorProps {
  form: TourFormModel;
  places: readonly PlaceOption[];
}

// ADM-TRIP02.13, .14: the card "Lịch trình", an ol of the lines in the order of the day, at most 20, then "Thêm dòng".
// Nothing is saved until Save, so Remove asks nothing. The order here is the order on the page of the tour (AC5).
export function TourItineraryEditor({ form, places }: TourItineraryEditorProps) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const text = useTourFieldText(form.values.itinerary, form.image.error);
  const titleId = useId();
  const hintId = useId();
  const { itinerary } = form.values;
  const isFull = itinerary.length >= TOUR_LIMITS.items;
  const addId = form.idOf('addLine');
  const listId = form.idOf('itinerary');

  /** What a line says, in the language of the admin: its place or its text, or nothing yet. */
  function contentOf(row: ItineraryRow): string | undefined {
    if (row.kind === ITINERARY_KIND.place)
      return places.find((place) => place.id === row.placeId)?.name;
    return row.texts[locale].trim() || undefined;
  }

  function errorText(field: TourField) {
    const error = form.errorOf(field);
    return error ? text.messageOf({ field, locale: null, error }) : undefined;
  }

  const listError = errorText('itinerary');
  const moved = form.movedTo === null ? undefined : itinerary[form.movedTo];
  const movedContent = moved && contentOf(moved);
  const movedAt = { position: (form.movedTo ?? 0) + 1, count: itinerary.length };

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card__head">
        <div>
          <h2 id={titleId} className="card__title">
            {t('itinerary.title')}
          </h2>
          <p id={hintId} className="card__desc">
            {t('itinerary.hint', { max: TOUR_LIMITS.items })}
          </p>
        </div>
      </div>

      {itinerary.length === 0 ? (
        <p className={routeStyles['muted']}>{t('itinerary.empty')}</p>
      ) : (
        // tabIndex -1: the link of "Tối đa 20 dòng" in the error summary comes here.
        <ol
          id={listId}
          className={styles['lines']}
          tabIndex={-1}
          aria-labelledby={titleId}
          aria-describedby={hintId}
        >
          {itinerary.map((row, index) => (
            <ItineraryLine
              key={row.key}
              form={form}
              places={places}
              row={row}
              index={index}
              content={contentOf(row)}
              errorText={errorText}
            />
          ))}
        </ol>
      )}

      {/* Always in the page, so a screen reader reads where a line went the moment it moves. */}
      <p className="visually-hidden" role="status">
        {moved
          ? movedContent
            ? t('itinerary.position', { ...movedAt, content: movedContent })
            : t('itinerary.positionOnly', movedAt)
          : null}
      </p>

      <div className={routeStyles['addStop']}>
        {/* aria-disabled, not disabled: the button keeps its focus once the last line it may add is there. */}
        <button
          id={addId}
          type="button"
          className="btn"
          aria-disabled={isFull ? true : undefined}
          aria-describedby={describedBy(isFull && `${addId}-full`)}
          onClick={form.addLine}
        >
          <Icon name="plus" className="btn__icon" />
          {t('itinerary.add')}
        </button>
        {isFull ? (
          <p id={`${addId}-full`} className="field__hint">
            {t('itinerary.full', { max: TOUR_LIMITS.items })}
          </p>
        ) : null}
      </div>
      <FieldError id={`${listId}-error`} message={listError} />
    </section>
  );
}

interface ItineraryLineProps extends TourItineraryEditorProps {
  row: ItineraryRow;
  index: number;
  content: string | undefined;
  errorText: (field: TourField) => string | undefined;
}

// ADM-TRIP02.14: a line, its number, its time, its kind (a place or a free text), then the select of its place, or where
// its text is entered with the text in the language of the admin and "Nhập chữ", which goes to the text of the line in
// the tab in view (ADM-TRIP02.24); then Up, Down and Remove.
function ItineraryLine({ form, places, row, index, content, errorText }: ItineraryLineProps) {
  const { t } = useTranslation(NS);
  const number = index + 1;
  const name =
    content === undefined
      ? t('itinerary.name', { number })
      : t('itinerary.nameWithContent', { number, content });
  const timeId = form.idOf(`itinerary[${index}].time`);
  const placeId = form.idOf(`itinerary[${index}].placeId`);
  const textId = form.idOf(`itinerary[${index}].texts`);
  const timeError = errorText(`itinerary[${index}].time`);
  const placeError = errorText(`itinerary[${index}].placeId`);
  const textError = errorText(`itinerary[${index}].texts`);

  return (
    <li className={styles['line']}>
      <span className={styles['number']} aria-hidden="true">
        {number}
      </span>
      <input
        id={timeId}
        className={`input ${styles['time'] ?? ''}`}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={t('itinerary.timePlaceholder')}
        aria-label={t('itinerary.time', { number })}
        value={row.time}
        aria-invalid={timeError !== undefined || undefined}
        aria-describedby={describedBy(timeError !== undefined && `${timeId}-error`)}
        onChange={(event) => form.setLine(index, { time: event.target.value })}
        onBlur={() => form.formatLineTime(index)}
      />
      <div className={styles['timeError']}>
        <FieldError id={`${timeId}-error`} message={timeError} />
      </div>

      <div className={styles['kind']}>
        <div className="seg" role="group" aria-label={t('itinerary.kind', { number })}>
          {KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              className={`seg__option ${styles['kindOption'] ?? ''}`}
              aria-pressed={row.kind === kind}
              onClick={() => form.setLine(index, { kind })}
            >
              {t(`itinerary.kinds.${kind}`)}
            </button>
          ))}
        </div>
      </div>

      <div className={styles['content']}>
        {row.kind === ITINERARY_KIND.place ? (
          <>
            <PlaceSelect
              id={placeId}
              places={places}
              value={row.placeId}
              aria-label={t('itinerary.place', { number })}
              aria-invalid={placeError !== undefined || undefined}
              aria-describedby={describedBy(placeError !== undefined && `${placeId}-error`)}
              onChange={(event) => form.setLine(index, { placeId: event.target.value })}
            />
            <FieldError id={`${placeId}-error`} message={placeError} />
          </>
        ) : (
          <>
            <div className={styles['text']}>
              {content === undefined ? null : (
                <span className={styles['preview']}>
                  {t('itinerary.preview', { text: content })}
                </span>
              )}
              <span id={`${textId}-hint`} className="field__hint">
                {t('itinerary.textHint')}
              </span>
              <button
                id={textId}
                type="button"
                className="btn btn--sm"
                aria-label={t('itinerary.enterTextOf', { number })}
                aria-describedby={describedBy(
                  `${textId}-hint`,
                  textError !== undefined && `${textId}-error`,
                )}
                onClick={() => form.goToItemText(index)}
              >
                {t('itinerary.enterText')}
              </button>
            </div>
            <FieldError id={`${textId}-error`} message={textError} />
          </>
        )}
      </div>

      <div className={styles['actions']}>
        <LineButton
          id={form.idOf(`itinerary[${index}].up`)}
          label={t('itinerary.up', { line: name })}
          icon="arrowUp"
          disabled={index === 0}
          onClick={() => form.moveLine(index, MOVE.up)}
        />
        <LineButton
          id={form.idOf(`itinerary[${index}].down`)}
          label={t('itinerary.down', { line: name })}
          icon="arrowDown"
          disabled={index === form.values.itinerary.length - 1}
          onClick={() => form.moveLine(index, MOVE.down)}
        />
        <LineButton
          label={
            content === undefined
              ? t('itinerary.remove', { number })
              : t('itinerary.removeWithContent', { number, content })
          }
          icon="x"
          disabled={false}
          onClick={() => form.removeLine(index)}
        />
      </div>
    </li>
  );
}
