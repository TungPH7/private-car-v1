import { useLocale, useTranslations } from 'next-intl';

import { defaultLocale, isLocale, type Locale, localeSettings } from '~/config/i18n';
import { drivingYears } from '~/features/fleet/model/driving-years';
import { textLangOf } from '~/features/info-pages/model/text-lang';
import { type Driver } from '~/lib/fleet/driver-schema';
import { type TextInLocale } from '~/lib/fleet/vehicle-type-schema';

/**
 * The name of a language a driver speaks, in that language (USR-FLT02.4). As in the language switcher, but for Chinese:
 * there it names the script the web is written in, 简体中文, and no one speaks a script.
 */
const spokenName = (language: Locale) =>
  language === 'zh' ? '中文' : localeSettings[language].nativeName;

/** A text with a `lang` of its own while it is not in the language of the page. */
interface MarkedText {
  readonly text: string;
  readonly lang: string | undefined;
}

/** The text of the profile of a driver, in the language of the page. */
export interface DriverProfileText {
  readonly speaks: string;
  readonly languages: readonly { readonly code: Locale; readonly name: string; lang: string }[];
  /** "14 years driving". */
  readonly years: string;
  /** "Lives in Hue". */
  readonly lives: string;
  readonly highlight: MarkedText;
  readonly introduction: MarkedText;
}

/** The text of the profile of a driver at the moment `now` (USR-FLT02.4–.7; AC6, AC7 of PCAR-154). */
export function useDriverProfile(driver: Driver, now: number): DriverProfileText {
  const t = useTranslations('Drivers');
  const activeLocale = useLocale();

  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
  const marked = ({ text, locale: textLocale }: TextInLocale): MarkedText => ({
    text,
    lang: textLangOf(textLocale, locale),
  });

  return {
    speaks: t('speaks'),
    languages: driver.languages.map((code) => ({
      code,
      name: spokenName(code),
      lang: localeSettings[code].languageTag,
    })),
    years: t('years', { count: drivingYears(driver.drivingSince, now) }),
    lives: t('lives', { place: t(`places.${driver.homePlace}`) }),
    highlight: marked(driver.highlight),
    introduction: marked(driver.introduction),
  };
}
