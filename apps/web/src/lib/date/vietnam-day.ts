/** The time zone of the business: every day the web writes is a day there. */
export const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/** Writes the parts of a day in Vietnam, with two digits for the month and the day. */
const VIETNAM_DAY = new Intl.DateTimeFormat('en', {
  timeZone: VIETNAM_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The day of a moment in Vietnam as `YYYY-MM-DD`: a value of a date field, or the `datetime` of a `<time>`. */
export function vietnamDay(moment: number | Date): string {
  const parts = VIETNAM_DAY.formatToParts(moment);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
