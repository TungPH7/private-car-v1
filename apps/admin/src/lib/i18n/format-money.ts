import { type Locale } from './config';

const VND = 'VND';

/** An amount of Vietnamese dong as the language of the admin writes it: "1.200.000 ₫" in Vietnamese, "₫1,200,000" in English. */
export function formatVnd(vnd: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: VND }).format(vnd);
}
