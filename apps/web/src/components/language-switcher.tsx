'use client';

import { useLocale, useTranslations } from 'next-intl';

import { LanguageList } from '~/components/language-list';
import { defaultLocale, isLocale, localeSettings } from '~/config/i18n';
import { type RouteSlugMap } from '~/lib/routes/route-slug-map';

import styles from './language-switcher.module.css';
import { useLanguageSwitcher } from './use-language-switcher';

interface LanguageSwitcherProps {
  /** The slugs of the routes of the page's language in the other languages, for the rows on a route page (AC28). */
  routeSlugs?: RouteSlugMap | undefined;
  /** The slugs of the tours in the other languages, for the rows on the page of a tour (AC8 of PCAR-104). */
  tourSlugs?: RouteSlugMap | undefined;
}

// USR-HOME01.5: the language switcher, a disclosure button over the list of the six languages. The rows are in the HTML
// the server sends even while the list is closed, so crawlers follow them (AC12, AC13); LanguageList draws them.
export function LanguageSwitcher({ routeSlugs, tourSlugs }: LanguageSwitcherProps = {}) {
  const t = useTranslations('LanguageSwitcher');
  const activeLocale = useLocale();
  const current = isLocale(activeLocale) ? activeLocale : defaultLocale;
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
      <LanguageList
        ref={listRef}
        id={listId}
        search={search}
        routeSlugs={routeSlugs}
        tourSlugs={tourSlugs}
        className={`ld-menu ld-glass-thick ${styles.list}`}
        data-align={align}
        hidden={!open}
        onSelect={close}
      />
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
