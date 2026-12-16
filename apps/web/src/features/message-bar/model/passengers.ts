/**
 * The passengers of the message bar (USR-HOME01.28, AC8 of PCAR-52): 2 by default, from 1 to 20; a larger group tells
 * us in the chat (Q4 of the SPEC). Pure functions: no React, no I/O.
 */

export const PASSENGERS_MIN = 1;
export const PASSENGERS_MAX = 20;
export const PASSENGERS_DEFAULT = 2;

const clamp = (value: number) => Math.min(PASSENGERS_MAX, Math.max(PASSENGERS_MIN, value));

/** The number after a press of "−" (-1) or "+" (+1), which stays in the range. */
export function stepPassengers(current: number, step: 1 | -1): number {
  return clamp(current + step);
}

/**
 * The number typed by hand, once the guest leaves the field: rounded, and brought back to 1 or 20 when out of the
 * range. An empty field, or one with no number, keeps the last number.
 */
export function clampPassengers(typed: string, last: number): number {
  const value = Number(typed);
  if (typed.trim() === '' || !Number.isFinite(value)) return last;
  return clamp(Math.round(value));
}
