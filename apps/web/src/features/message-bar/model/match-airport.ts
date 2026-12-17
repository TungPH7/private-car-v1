/**
 * How the message bar knows a place the guest typed (USR-HOME01.23 and .25, AC5 of PCAR-52, NFR22): the text of From
 * or To is one of the places of the visible routes when it is the name of that place in the language of the page or in
 * English, after the same normalization on both sides. Pure functions: no React, no I/O.
 */

/** A place of a visible route of the language, as the message bar knows it. */
export interface MessagePlace {
  /** The name in the language of the page: the suggestion of From and To. */
  readonly name: string;
  /** The English name, for the summary line of the message (AC2). */
  readonly nameEn: string;
  readonly isAirport: boolean;
}

/** Spaces of any kind, the ideographic space U+3000 included, which `\s` matches. */
const SPACES = /\s+/gu;

/** The combining marks that NFD splits from a letter: accents, tones, the dakuten of kana. */
const COMBINING_MARKS = /\p{M}/gu;

/** `đ` does not split into `d` and a mark in Unicode, so it becomes `d` on its own (after the text is lowercase). */
const D_WITH_STROKE = /đ/gu;

/**
 * The text of a name as the bar compares it (NFR22): NFC; no space at either end, and one space between words; lowercase;
 * no accent, by NFD then dropping the combining marks; and `đ`, `Đ` as `d`.
 */
export function normalizePlaceName(text: string): string {
  return text
    .normalize('NFC')
    .replace(SPACES, ' ')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(D_WITH_STROKE, 'd');
}

/** The place whose name in the language of the page, or in English, is the text; none for an empty text. */
export function matchPlace(
  text: string,
  places: readonly MessagePlace[],
): MessagePlace | undefined {
  const typed = normalizePlaceName(text);
  if (typed === '') return undefined;
  return places.find(
    (place) =>
      normalizePlaceName(place.name) === typed || normalizePlaceName(place.nameEn) === typed,
  );
}

/** Whether the text of From is an airport, so the message asks for the flight number (AC5). */
export function matchAirport(text: string, places: readonly MessagePlace[]): boolean {
  return matchPlace(text, places)?.isAirport === true;
}
