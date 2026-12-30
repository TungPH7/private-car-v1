import { vietnamDay } from '~/lib/date/vietnam-day';

/** The years a driver has driven at a moment (AC7 of PCAR-154): the year it is then in Vietnam, less the first one. */
export function drivingYears(drivingSince: number, moment: number | Date): number {
  return Number(vietnamDay(moment).slice(0, 'YYYY'.length)) - drivingSince;
}
