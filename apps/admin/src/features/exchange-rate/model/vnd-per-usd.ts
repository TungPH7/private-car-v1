import { type Locale } from '@/lib/i18n/config';

// The rule of the exchange rate field (ADM-SET02.5, AC45): the number of dong for 1 US dollar. Empty is valid, and the
// web then shows VND only; anything else must be a whole number from 10,000 to 100,000, the bounds of the api and of
// the CHECK of app.usd_exchange_rate. The owner may type it with or without the digit groups of Vietnamese ("26.000")
// or English ("26,000").

/** The bounds of the exchange rate, in dong for 1 US dollar. */
export const VND_PER_USD = {
  min: 10_000,
  max: 100_000,
} as const;

/** What the field holds: no rate, a valid rate, or text that is not one. */
export type VndPerUsdInput =
  | { status: 'empty' }
  | { status: 'valid'; value: number }
  | { status: 'invalid' };

/** Digits only, or digits in groups of three split by one kind of separator, "." or ",". */
const WHOLE_NUMBER = /^(?:\d+|\d{1,3}(?:([.,])\d{3})(?:\1\d{3})*)$/;
const GROUP_SEPARATORS = /[.,]/g;

/** Reads the text of the field. */
export function readVndPerUsd(text: string): VndPerUsdInput {
  const trimmed = text.trim();
  if (trimmed === '') return { status: 'empty' };
  if (!WHOLE_NUMBER.test(trimmed)) return { status: 'invalid' };
  const value = Number(trimmed.replace(GROUP_SEPARATORS, ''));
  if (value < VND_PER_USD.min || value > VND_PER_USD.max) return { status: 'invalid' };
  return { status: 'valid', value };
}

/** A rate in the digit groups of the language of the admin, as "26.000" in Vietnamese and "26,000" in English. */
export function formatVndPerUsd(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}
