import { type Locale } from './config';

const MINUTES_PER_HOUR = 60;

/** The distance of a route in kilometres of the language, as `120 km`, or `1.250 km` in Vietnamese. */
export function formatDistance(km: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'kilometer',
    unitDisplay: 'short',
  }).format(km);
}

/**
 * The duration of a route in hours and minutes of the language, as `3 giờ`, `2 giờ 30 phút` or `2 hours 30 minutes`:
 * each unit in its long form, joined as a list of units, both from the CLDR data of `Intl`, as the web writes it. A
 * part that is 0 is left out.
 */
export function formatDuration(totalMinutes: number, locale: Locale): string {
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  const parts: string[] = [];
  if (hours > 0) parts.push(formatUnit(hours, 'hour', locale));
  if (minutes > 0 || hours === 0) parts.push(formatUnit(minutes, 'minute', locale));
  return new Intl.ListFormat(locale, { type: 'unit', style: 'narrow' }).format(parts);
}

function formatUnit(value: number, unit: 'hour' | 'minute', locale: Locale): string {
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(value);
}
