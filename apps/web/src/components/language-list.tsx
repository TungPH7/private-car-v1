'use client';

import { type Ref } from 'react';

import { useLocale } from 'next-intl';

import { defaultLocale, isLocale, localeSettings, locales } from '~/config/i18n';
import { getPathname, usePathname } from '~/i18n/navigation';

interface LanguageListProps {
  ref?: Ref<HTMLUListElement>;
  /** The query of the page, appended to every row so `gclid` and `utm_*` survive a change of language (AC12). */
  search: string;
  /** The classes of the list, `ld-menu` and its place. */
  className: string;
  id?: string;
  /** The id of the visible label of the list, when it has one, such as "Language" in the mobile menu. */
  labelledBy?: string;
  hidden?: boolean;
  /** Which edge of its button the list lines up with, for the switcher of the header. */
  'data-align'?: string;
  /** Called when a row is chosen. */
  onSelect?: () => void;
}

/**
 * The six languages of the web, the list of the language switcher (USR-HOME01.5) and of the mobile menu
 * (USR-HOME01.7). Each row is a plain link with the hreflang and lang of its language, in the HTML the server sends, so
 * crawlers follow it and screen readers read each name in its language (AC12, AC13). The names of Korean, Japanese and
 * Chinese show in the fonts of the device, through the :lang() of base.css: no CJK font file (AC16).
 */
export function LanguageList({
  ref,
  search,
  className,
  id,
  labelledBy,
  hidden,
  onSelect,
  'data-align': align,
}: LanguageListProps) {
  const activeLocale = useLocale();
  const current = isLocale(activeLocale) ? activeLocale : defaultLocale;
  const pathname = usePathname();

  return (
    <ul
      ref={ref}
      id={id}
      className={className}
      aria-labelledby={labelledBy}
      data-align={align}
      hidden={hidden}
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
              onClick={onSelect}
            >
              {nativeName}
              <span className="ld-menu__end">
                {isCurrent ? <CheckIcon /> : null}
                <span className="ld-menu__code">{locale.toUpperCase()}</span>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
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
