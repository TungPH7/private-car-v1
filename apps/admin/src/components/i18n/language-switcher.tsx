import { useTranslation } from 'react-i18next';

import { useLocale } from '@/lib/i18n/use-locale';

// The language control of the sign-in page (ADM-AUTH01.7): a .seg with a button per language of the admin, the one
// in use pressed. A choice applies at once and is kept, like the Language menu of the account block (ADM-SET01.8).
// Each name is written in its own language and marked so, for screen readers.
export function LanguageSwitcher() {
  const { t } = useTranslation();
  const { locale, locales, labels, setLocale } = useLocale();

  return (
    <div role="group" aria-label={t('language.label')} className="seg">
      {locales.map((value) => (
        <button
          key={value}
          type="button"
          lang={value}
          className="seg__option"
          aria-pressed={value === locale}
          onClick={() => setLocale(value)}
        >
          {labels[value]}
        </button>
      ))}
    </div>
  );
}
