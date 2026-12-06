'use client';

import { useLocale, useTranslations } from 'next-intl';

import { defaultLocale, isLocale, localeSettings, locales } from '~/config/i18n';
import { getPathname, usePathname } from '~/i18n/navigation';

import styles from './language-switcher.module.css';
import { useLanguageSwitcher } from './use-language-switcher';

// USR-HOME01.5: the language switcher. Each row is a link with the hreflang and lang of its language, in the HTML the
// server sends even while the list is closed, so crawlers follow it and screen readers read each name in its language
// (AC12, AC13). The names of Korean, Japanese and Chinese show in the fonts of the device, through the :lang() of
// base.css: no CJK font file (AC16).
export function LanguageSwitcher() {
  const t = useTranslations('LanguageSwitcher');
  const activeLocale = useLocale();
  const current = isLocale(activeLocale) ? activeLocale : defaultLocale;
  const pathname = usePathname();
  const {
    open,
    search,
    align,
    listId,
    rootRef,
    buttonRef,
    listRef,
    toggle,
    close,
    onKeyDown,
    onBlur,
  } = useLanguageSwitcher();

  return (
    <div ref={rootRef} className={styles.root} onKeyDown={onKeyDown} onBlur={onBlur}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-expanded={open}
        aria-controls={listId}
        aria-label={t('buttonLabel', { language: localeSettings[current].nativeName })}
        onClick={toggle}
      >
        <GlobeIcon />
        {current.toUpperCase()}
        <span className={styles.chevron}>
          <ChevronIcon />
        </span>
      </button>
      <ul
        ref={listRef}
        id={listId}
        className={`ld-menu ld-glass-thick ${styles.list}`}
        data-align={align}
        hidden={!open}
      >
        {locales.map((locale) => {
          const { languageTag, nativeName } = localeSettings[locale];
          const href = `${getPathname({ href: pathname, locale })}${search}`;
          const isCurrent = locale === current;
          return (
            <li key={locale}>
              <a
                className="ld-menu__item"
                href={href}
                hrefLang={languageTag}
                lang={languageTag}
                aria-current={isCurrent ? 'true' : undefined}
                onClick={close}
              >
                {nativeName}
                <span className={styles.end}>
                  {isCurrent ? <CheckIcon /> : null}
                  <span className="ld-menu__code">{locale.toUpperCase()}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function GlobeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5S9.7 5.9 12 3.5z" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}
