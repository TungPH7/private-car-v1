import { useTranslation } from 'react-i18next';

import { type LanguageTab, LanguageTabs } from '@/components/form/language-tabs';
import {
  CONTENT_LOCALE_NAMES,
  CONTENT_LOCALES,
  type ContentLocale,
  isContentLocale,
} from '@/config/content-locales';
import { FieldError } from '@/features/routes/components/route-field-parts';
import { describedBy } from '@/features/routes/components/use-route-field-text';

import { CONTACT_LIMITS, messageLengthOf } from '../model/contact-settings-rules';
import styles from './opening-message-card.module.css';
import { SettingsCard } from './settings-card';
import { type ContactSettingsFormModel } from './use-contact-settings-form';
import { type ContactSettingsText } from './use-contact-settings-text';

const NS = 'contact-settings';
const MESSAGE_ROWS = 3;

interface OpeningMessageCardProps {
  form: ContactSettingsFormModel;
  text: ContactSettingsText;
}

/** ADM-SET03.4, .5: the message of each language, and the message as a guest sends it. */
export function OpeningMessageCard({ form, text }: OpeningMessageCardProps) {
  const { t } = useTranslation(NS);

  const tabs: LanguageTab[] = CONTENT_LOCALES.map((locale) => {
    const isEmpty = messageLengthOf(form.values.openingMessages[locale]) === 0;
    const status = isEmpty ? 'incomplete' : 'complete';
    return {
      value: locale,
      code: locale.toUpperCase(),
      name: CONTENT_LOCALE_NAMES[locale],
      status,
      statusLabel: t(`message.tabStatus.${status}`),
      invalid: form.localeHasErrors(locale),
    };
  });

  return (
    <SettingsCard title={t('message.title')} description={t('message.description')}>
      <LanguageTabs
        label={t('message.tabs')}
        tabs={tabs}
        selected={form.tab}
        onSelect={(value) => {
          if (isContentLocale(value)) form.selectTab(value);
        }}
        renderPanel={({ value }) =>
          isContentLocale(value) ? <MessageField form={form} text={text} locale={value} /> : null
        }
      />
    </SettingsCard>
  );
}

function MessageField({ form, text, locale }: OpeningMessageCardProps & { locale: ContentLocale }) {
  const { t } = useTranslation(NS);
  const field = `openingMessages.${locale}` as const;
  const id = form.idOf(field);
  const message = form.values.openingMessages[locale];
  const error = form.errorAt(field);
  const count = messageLengthOf(message);
  const max = CONTACT_LIMITS.message;
  const over = count > max;

  return (
    <>
      <div className="field">
        <div className="field__head">
          <label className="field__label" htmlFor={id}>
            {t('message.label')}
          </label>
          <span
            id={`${id}-counter`}
            className={`field__counter ${over ? 'field__counter--over' : ''}`.trim()}
          >
            {t('message.counter', { count, max })}
            {over ? ` · ${t('message.tooLong')}` : null}
          </span>
          {/* Read once the text goes over the limit, not at every character. */}
          <span className="visually-hidden" role="status">
            {over ? t('message.counterOver', { max }) : null}
          </span>
        </div>
        <textarea
          id={id}
          className="textarea"
          rows={MESSAGE_ROWS}
          value={message}
          aria-invalid={error !== undefined || undefined}
          aria-describedby={describedBy(
            `${id}-counter`,
            `${id}-hint`,
            error !== undefined && `${id}-error`,
          )}
          onChange={(event) => form.setMessage(locale, event.target.value)}
        />
        <p id={`${id}-hint`} className="field__hint">
          {t('message.hint')}
        </p>
        <FieldError id={`${id}-error`} message={error && text.messageOf(error)} />
      </div>
      {count === 0 ? null : (
        <div className={styles['preview']}>
          <p className="field__hint">{t('message.preview')}</p>
          <p className={styles['bubble']}>{form.messageIn(locale)}</p>
        </div>
      )}
    </>
  );
}
