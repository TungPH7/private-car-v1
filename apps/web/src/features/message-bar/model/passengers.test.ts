import { describe, expect, it } from 'vitest';

import {
  clampPassengers,
  PASSENGERS_DEFAULT,
  PASSENGERS_MAX,
  PASSENGERS_MIN,
  stepPassengers,
} from '~/features/message-bar/model/passengers';

// The passengers of the message bar (USR-HOME01.28, AC8 of PCAR-52): 2 by default, from 1 to 20.

describe('passengers', () => {
  it('starts at 2, from 1 to 20', () => {
    expect([PASSENGERS_DEFAULT, PASSENGERS_MIN, PASSENGERS_MAX]).toEqual([2, 1, 20]);
  });
});

describe('stepPassengers', () => {
  it('adds or takes away one', () => {
    expect(stepPassengers(2, 1)).toBe(3);
    expect(stepPassengers(2, -1)).toBe(1);
  });

  it('stays at 1 and at 20, the ends of the range', () => {
    expect(stepPassengers(1, -1)).toBe(1);
    expect(stepPassengers(20, 1)).toBe(20);
  });
});

describe('clampPassengers', () => {
  it.each([
    ['7', 7],
    ['0', 1],
    ['-3', 1],
    ['21', 20],
    ['150', 20],
    ['2.6', 3],
  ])('turns "%s" typed by hand into %i', (typed, expected) => {
    expect(clampPassengers(typed, 2)).toBe(expected);
  });

  it('keeps the last number when the field is left empty or holds no number', () => {
    expect(clampPassengers('', 5)).toBe(5);
    expect(clampPassengers('abc', 5)).toBe(5);
  });
});
