import { type Locale, locales } from '@/lib/i18n/config';
import { useLocale } from '@/lib/i18n/use-locale';

import { type AdminFaqItem } from '../api/faq';

interface QuestionText {
  text: string;
  locale: Locale;
}

/** The words that name a question in the list (ADM-INFO03.3), in the two languages of the admin. */
export function useQuestionText() {
  const { locale } = useLocale();

  function textIn(item: AdminFaqItem, language: Locale): QuestionText | null {
    const text = item.translations[language]?.question;
    return text ? { text, locale: language } : null;
  }

  /** The question in the language of the admin, or in English, which every question has. */
  function titleOf(item: AdminFaqItem): QuestionText {
    return textIn(item, locale) ?? textIn(item, 'en') ?? { text: '', locale };
  }

  /** The question in the other language, when the title does not already say it. */
  function otherOf(item: AdminFaqItem): QuestionText | null {
    const shown = titleOf(item).locale;
    const other = locales.find((language) => language !== shown && language !== locale);
    return other === undefined ? null : textIn(item, other);
  }

  return { titleOf, otherOf };
}
