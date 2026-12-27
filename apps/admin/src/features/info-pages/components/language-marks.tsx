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

/**
 * The six languages of the web by their codes (ADM-INFO01.4, ADM-INFO03.3): filled for one with a text, a ring for one
 * with none, so the colour is not alone. A screen reader hears their names instead, as one image.
 */
export function LanguageMarks({ locales: complete }: LanguageMarksProps) {
  const { t } = useTranslation('info-pages');
  const { locale: adminLocale } = useLocale();
  const namesOf = (hasText: boolean) =>
    CONTENT_LOCALES.filter((locale) => complete.includes(locale) === hasText).map(
      (locale) => CONTENT_LOCALE_NAMES[locale],
    );
  const words = new Intl.ListFormat(adminLocale, { type: 'unit' });
  const missing = namesOf(false);
  const label = [
    t('list.languages', { complete: words.format(namesOf(true)) }),
    ...(missing.length > 0 ? [t('list.missing', { missing: words.format(missing) })] : []),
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
