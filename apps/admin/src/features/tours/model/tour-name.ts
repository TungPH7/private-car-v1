import { CONTENT_LOCALES, type ContentLocale } from '@/config/content-locales';

/** The name of a tour as the admin shows it, with the language it is written in. */
export interface TourName {
  text: string;
  language: ContentLocale;
}

/**
 * The name of a tour in the language of the admin (ADM-TRIP01.8). A tour may have no name there yet, as a draft does:
 * then its English name, then that of the first language that has one, and null when no language has a name.
 */
export function tourNameOf(
  names: Readonly<Record<ContentLocale, string | null>>,
  adminLanguage: ContentLocale,
): TourName | null {
  for (const language of [adminLanguage, 'en', ...CONTENT_LOCALES] as const) {
    const text = names[language]?.trim();
    if (text) return { text, language };
  }
  return null;
}
