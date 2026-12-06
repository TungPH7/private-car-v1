import { type Locale } from './config';

/**
 * A moment as the local time of the device, HH:mm on a 24-hour clock in every language, such as the "Saved at 10:42"
 * of the save status line (ADM-SET01.10).
 */
export function formatClockTime(isoInstant: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(isoInstant));
}
