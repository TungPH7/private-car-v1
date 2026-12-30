import { useTranslation } from 'react-i18next';

import {
  CONTENT_LOCALE_NAMES,
  CONTENT_LOCALES,
  type ContentLocale,
} from '@/config/content-locales';
import { useLocale } from '@/lib/i18n/use-locale';

interface LanguageMarksProps {
  /** The languages that have a text. */
  locales: readonly ContentLocale[];
}

interface LanguageCodesProps extends LanguageMarksProps {
  /** Says which languages have a text, given their names, such as "Đã có mẫu xe: English". */
  completeOf: (names: string) => string;
  /** Says which have none. */
  missingOf: (names: string) => string;
}

/**
 * The six languages of the web by their codes (ADM-INFO01.4, ADM-INFO03.3): filled for one with a text, a ring for one
 * with none, so the colour is not alone. A screen reader hears their names instead, as one image.
 */
export function LanguageMarks({ locales }: LanguageMarksProps) {
  const { t } = useTranslation('info-pages');
  return (
    <LanguageCodes
      locales={locales}
      completeOf={(complete) => t('list.languages', { complete })}
      missingOf={(missing) => t('list.missing', { missing })}
    />
  );
}

/** The same marks in the words of another page, such as the models of a car (ADM-FLT01.3 of PCAR-154). */
export function LanguageCodes({ locales: complete, completeOf, missingOf }: LanguageCodesProps) {
  const { locale: adminLocale } = useLocale();
  const namesOf = (hasText: boolean) =>
    CONTENT_LOCALES.filter((locale) => complete.includes(locale) === hasText).map(
      (locale) => CONTENT_LOCALE_NAMES[locale],
    );
  const words = new Intl.ListFormat(adminLocale, { type: 'unit' });
  const present = namesOf(true);
  const missing = namesOf(false);
  const label = [
    ...(present.length > 0 ? [completeOf(words.format(present))] : []),
    ...(missing.length > 0 ? [missingOf(words.format(missing))] : []),
  ].join('; ');

  return (
    <span className="lang-codes" role="img" aria-label={label}>
      {CONTENT_LOCALES.map((locale) => (
        <span
          key={locale}
          className={`lang-code ${complete.includes(locale) ? 'lang-code--done' : 'lang-code--todo'}`}
        >
          {locale.toUpperCase()}
        </span>
      ))}
    </span>
  );
}
