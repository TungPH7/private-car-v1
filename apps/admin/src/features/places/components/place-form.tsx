import { type MouseEvent, type RefObject, useId } from 'react';

import { useTranslation } from 'react-i18next';

import { type LanguageTab, LanguageTabs } from '@/components/form/language-tabs';
import { TextAreaField } from '@/components/form/text-area-field';
import { TextField } from '@/components/form/text-field';
import { Icon } from '@/components/icon/icon';
import {
  CONTENT_LOCALE_NAMES,
  CONTENT_LOCALES,
  type ContentLocale,
  isContentLocale,
} from '@/config/content-locales';
import { ImageUpload } from '@/features/images/components/image-upload';
import { useImageText } from '@/features/images/components/use-image-text';
import { type AdminPlace, PICKUP_ITEMS } from '@/features/places/api/places';
import {
  IMAGE_FIELD,
  PLACE_ERROR,
  PLACE_LIMITS,
  type PlaceErrorCode,
  type PlaceFieldError,
} from '@/features/places/model/place-form-rules';
import { formatClockTime } from '@/lib/i18n/format-time';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './place-form.module.css';
import { fieldOf, type TextPart, usePlaceForm } from './use-place-form';

const NS = 'places';
const TEXTAREA_ROWS = 3;

/** The limit a message of an error names, such as the 100 characters of a name. */
const LIMIT_OF: Partial<Record<PlaceErrorCode, number>> = {
  [PLACE_ERROR.nameTooLong]: PLACE_LIMITS.name,
  [PLACE_ERROR.descriptionTooLong]: PLACE_LIMITS.description,
  [PLACE_ERROR.pickupTooLong]: PLACE_LIMITS.pickupItem,
};

/** The label of each text field, as the form and its error summary name it. */
const LABEL_OF = {
  name: 'form.name',
  description: 'form.descriptionLabel',
  whereDriverWaits: 'form.pickup.whereDriverWaits',
  howLongWeWait: 'form.pickup.howLongWeWait',
  ifFlightIsLate: 'form.pickup.ifFlightIsLate',
} as const satisfies Record<TextPart, string>;

/** The text field a path such as `translations.vi.airportPickup.howLongWeWait` names. */
function partOf(field: string): TextPart {
  const last = field.split('.').at(-1);
  if (last === 'description') return 'description';
  return PICKUP_ITEMS.find((item) => item === last) ?? 'name';
}

/** The message of an error of a field of `locale`, in the language of the admin. */
function useErrorMessage() {
  const { t } = useTranslation(NS);
  return (error: PlaceErrorCode, locale: ContentLocale | null) =>
    t(`fieldErrors.${error}`, {
      language: locale ? t(`inLanguage.${locale}`) : '',
      max: LIMIT_OF[error] ?? 0,
    });
}

interface PlaceFormProps {
  /** The saved place, or null for the form of a new one. */
  place: AdminPlace | null;
}

// The form of a place (ADM-ROUT04.5–.16): the error summary, the card "Thông tin chung" with the airport switch, the
// card "Nội dung theo ngôn ngữ" with a tab per language (name, short description, and the airport pickup of an
// airport), then Save with what a failed save says, and the save status line below 761px. The card "Thông tin chung"
// also holds the image (.8). use-place-form.ts holds the logic. The delete area (.17, .18) is the Story "Xóa địa điểm".
export function PlaceForm({ place }: PlaceFormProps) {
  const { t } = useTranslation(NS);
  const { locale: adminLocale } = useLocale();
  const form = usePlaceForm(place);
  const message = useErrorMessage();
  const imageText = useImageText();
  const generalId = useId();
  const contentId = useId();
  const airportLabelId = useId();
  const airportHintId = useId();

  const tabs: LanguageTab[] = CONTENT_LOCALES.map((locale) => {
    const named = form.values.translations[locale].name.trim() !== '';
    return {
      value: locale,
      code: locale.toUpperCase(),
      name: CONTENT_LOCALE_NAMES[locale],
      status: named ? 'complete' : 'incomplete',
      statusLabel: t(named ? 'form.tabStatus.complete' : 'form.tabStatus.incomplete'),
      invalid: form.localeHasErrors(locale),
    };
  });

  /** The text field of `part` in `locale`, with its error under it. */
  function textField(locale: ContentLocale, part: TextPart) {
    const field = fieldOf(locale, part);
    const error = form.errorOf(field);
    const shared = {
      id: form.idOf(field),
      label: t(LABEL_OF[part]),
      value:
        part === 'name' || part === 'description'
          ? form.values.translations[locale][part]
          : form.values.translations[locale].airportPickup[part],
      error: error ? message(error, locale) : undefined,
    };
    if (part === 'name')
      return (
        <TextField
          {...shared}
          type="text"
          placeholder={t('form.namePlaceholder')}
          onChange={(event) => form.setText(locale, part, event.target.value)}
        />
      );
    return (
      <TextAreaField
        {...shared}
        rows={TEXTAREA_ROWS}
        placeholder={part === 'description' ? t('form.descriptionPlaceholder') : undefined}
        onChange={(event) => form.setText(locale, part, event.target.value)}
      />
    );
  }

  return (
    <form className={styles['form']} noValidate onSubmit={form.submit}>
      {form.errors.length > 0 ? (
        <ErrorSummary
          errors={form.errors}
          summaryRef={form.summaryRef}
          hrefOf={(error) => (error.field ? `#${form.idOf(error.field)}` : undefined)}
          imageMessage={form.image.error === null ? '' : imageText.errorOf(form.image.error)}
          onGo={form.goToField}
        />
      ) : null}

      <section className="card" aria-labelledby={generalId}>
        <div className="card__head">
          <h2 id={generalId} className="card__title">
            {t('form.general')}
          </h2>
        </div>
        <div className={styles['switchRow']}>
          <div className={styles['switchText']}>
            <span id={airportLabelId} className="field__label">
              {t('form.isAirport')}
            </span>
            <p id={airportHintId} className="field__hint">
              {t('form.isAirportHint')}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={form.values.isAirport}
            aria-labelledby={airportLabelId}
            aria-describedby={airportHintId}
            onClick={() => form.setAirport(!form.values.isAirport)}
          >
            <span className="switch__knob" />
          </button>
        </div>
        {/* Always in the page, so a screen reader reads the warning the moment the switch goes off. */}
        <div role="status">
          {form.airportOffWarning ? (
            <p className={styles['warning']}>
              <Icon name="alertCircle" className={styles['warningIcon'] ?? ''} />
              {t('form.airportOffWarning')}
            </p>
          ) : null}
        </div>
        <div className={styles['image']}>
          <ImageUpload
            upload={form.image}
            label={t('form.image')}
            description={t('form.imageDescription')}
            emptyText={t('form.imageEmpty')}
            buttonId={form.idOf(IMAGE_FIELD)}
          />
        </div>
      </section>

      <section className="card" aria-labelledby={contentId}>
        <div className="card__head">
          <h2 id={contentId} className="card__title">
            {t('form.content')}
          </h2>
        </div>
        <LanguageTabs
          label={t('form.content')}
          tabs={tabs}
          selected={form.tab}
          onSelect={(value) => {
            if (isContentLocale(value)) form.selectTab(value);
          }}
          renderPanel={(tab) => {
            if (!isContentLocale(tab.value)) return null;
            const locale = tab.value;
            return (
              <>
                {textField(locale, 'name')}
                {textField(locale, 'description')}
                {form.values.isAirport ? (
                  <fieldset className={styles['pickup']}>
                    <legend className={styles['legend']}>{t('form.pickup.legend')}</legend>
                    <p className="field__hint">{t('form.pickup.hint')}</p>
                    {PICKUP_ITEMS.map((item) => (
                      <div key={item}>{textField(locale, item)}</div>
                    ))}
                  </fieldset>
                ) : null}
              </>
            );
          }}
        />
      </section>

      <div className={styles['actions']}>
        {/* aria-disabled, not disabled: the button keeps its focus while it saves or the image uploads. */}
        <button
          type="submit"
          className={`btn btn--primary ${styles['save'] ?? ''}`}
          aria-disabled={form.isSaveHeld ? true : undefined}
        >
          {form.isSaving ? t('form.saving') : t('form.save')}
        </button>

        {form.saveErrorKey ? (
          <div className={styles['saveError']}>
            <p className="alert" role="alert">
              <Icon name="alertCircle" className="alert__icon" />
              {t(form.saveErrorKey)}
            </p>
            {form.saveErrorKey === 'saveErrors.conflict' ? (
              <button type="button" className="btn btn--sm" onClick={() => void form.reload()}>
                {t('saveErrors.reload')}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* The save status line of ADM-SET01.10 below 761px; the top bar shows it from 761px. */}
        <p className={styles['status']} role="status">
          {form.savedAt ? (
            <>
              <span className="status-dot" aria-hidden="true" />
              {t('shell.savedAt', {
                ns: 'common',
                time: formatClockTime(form.savedAt, adminLocale),
              })}
            </>
          ) : null}
        </p>
      </div>
    </form>
  );
}

interface ErrorSummaryProps {
  errors: readonly PlaceFieldError[];
  summaryRef: RefObject<HTMLDivElement | null>;
  hrefOf: (error: PlaceFieldError) => string | undefined;
  /** What the image field says, for its line in the summary. */
  imageMessage: string;
  onGo: (error: PlaceFieldError) => void;
}

// ADM-ROUT04.5 as ADM-ROUT02.5: "N lỗi, chưa lưu." then a link per wrong field, which opens its tab and focuses it. The
// focus comes here when a save cannot go.
function ErrorSummary({ errors, summaryRef, hrefOf, imageMessage, onGo }: ErrorSummaryProps) {
  const { t } = useTranslation(NS);
  const message = useErrorMessage();

  return (
    <div ref={summaryRef} className="alert alert-summary" role="alert" tabIndex={-1}>
      <p className="alert-summary__title">
        <Icon name="alertCircle" className="alert__icon" />
        {t('summary.title', { count: errors.length })}
      </p>
      <ul className="alert-summary__list">
        {errors.map((error, index) => {
          const href = hrefOf(error);
          const go = (event: MouseEvent<HTMLAnchorElement>) => {
            event.preventDefault();
            onGo(error);
          };
          // The image, outside the tabs: "Ảnh: <what the field says>", as "Giá 4 chỗ: …" of ADM-ROUT02.5.
          if (error.field === IMAGE_FIELD)
            return (
              <li key={IMAGE_FIELD}>
                <a href={href} onClick={go}>
                  {t('summary.field', { field: t('form.image'), message: imageMessage })}
                </a>
              </li>
            );
          const text = message(error.error, error.locale);
          if (error.field === null || error.locale === null || href === undefined)
            return <li key={`invalid-${String(index)}`}>{text}</li>;
          return (
            <li key={error.field}>
              <a href={href} onClick={go}>
                {t('summary.item', {
                  language: t(`languages.${error.locale}`),
                  field: t(LABEL_OF[partOf(error.field)]),
                  message: text,
                })}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
