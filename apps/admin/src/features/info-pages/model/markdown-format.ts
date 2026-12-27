// What the buttons of the Markdown toolbar do to a text (ADM-INFO02.5), framework-free: each takes the text and its
// selection, and gives both back changed. A button of a line, such as a heading or a list, works on every line the
// selection touches, and takes its sign off again when all of them have it.

export const MARKDOWN_FORMATS = [
  'heading',
  'subheading',
  'bold',
  'bullets',
  'numbers',
  'link',
] as const;
export type MarkdownFormat = (typeof MARKDOWN_FORMATS)[number];

/** A text and what is selected in it, as `selectionStart` and `selectionEnd` of a textarea. */
export interface TextSelection {
  text: string;
  start: number;
  end: number;
}

const BOLD = '**';
/** Where a new link goes until the admin types over it: no host yet, so Save refuses one left as it is. */
const NEW_TARGET = 'https://';
/** The sign at the start of a line: a heading, a dot or a number. */
const LINE_SIGN = /^(?:#{2,3}|[-*]|\d{1,3}\.) /;

type LineFormat = Exclude<MarkdownFormat, 'bold' | 'link'>;

const HAS_SIGN: Record<LineFormat, RegExp> = {
  heading: /^## /,
  subheading: /^### /,
  bullets: /^[-*] /,
  numbers: /^\d{1,3}\. /,
};

/** The sign of `format` for the line `number` of a list, from 1. */
function signOf(format: LineFormat, number: number): string {
  switch (format) {
    case 'heading':
      return '## ';
    case 'subheading':
      return '### ';
    case 'bullets':
      return '- ';
    case 'numbers':
      return `${String(number)}. `;
  }
}

function formatLines(format: LineFormat, { text, start, end }: TextSelection): TextSelection {
  const from = text.slice(0, start).lastIndexOf('\n') + 1;
  const nextBreak = text.indexOf('\n', end);
  const to = nextBreak === -1 ? text.length : nextBreak;
  const lines = text.slice(from, to).split('\n');
  // A blank line between two others stays blank; a line alone gets its sign, to type after it.
  const counts = (line: string) => lines.length === 1 || line.trim() !== '';
  const remove = lines.filter(counts).every((line) => HAS_SIGN[format].test(line));

  let number = 0;
  const changed = lines.map((line) => {
    if (!counts(line)) return line;
    const bare = line.replace(LINE_SIGN, '');
    if (remove) return bare;
    number += 1;
    return signOf(format, number) + bare;
  });

  const block = changed.join('\n');
  const next = text.slice(0, from) + block + text.slice(to);
  // Several lines stay selected as a whole; in one line the selection keeps its place in the words.
  if (lines.length > 1) return { text: next, start: from, end: from + block.length };
  const shift = block.length - (to - from);
  const move = (at: number) => Math.max(from, at + shift);
  return { text: next, start: move(start), end: move(end) };
}

function formatBold({ text, start, end }: TextSelection): TextSelection {
  const selected = text.slice(start, end);
  const before = text.slice(0, start);
  const after = text.slice(end);

  if (selected !== '' && before.endsWith(BOLD) && after.startsWith(BOLD)) {
    const from = start - BOLD.length;
    const next = before.slice(0, -BOLD.length) + selected + after.slice(BOLD.length);
    return { text: next, start: from, end: from + selected.length };
  }
  if (selected.length > 2 * BOLD.length && selected.startsWith(BOLD) && selected.endsWith(BOLD)) {
    const inside = selected.slice(BOLD.length, -BOLD.length);
    return { text: before + inside + after, start, end: start + inside.length };
  }
  const from = start + BOLD.length;
  return {
    text: before + BOLD + selected + BOLD + after,
    start: from,
    end: from + selected.length,
  };
}

function formatLink({ text, start, end }: TextSelection, linkText: string): TextSelection {
  const label = `[${text.slice(start, end) || linkText}](`;
  const target = start + label.length;
  return {
    text: `${text.slice(0, start)}${label}${NEW_TARGET})${text.slice(end)}`,
    start: target,
    end: target + NEW_TARGET.length,
  };
}

/** The text and the selection after a button of the toolbar; `linkText` is the text of a link made with none selected. */
export function formatMarkdown(
  format: MarkdownFormat,
  selection: TextSelection,
  linkText: string,
): TextSelection {
  if (format === 'bold') return formatBold(selection);
  if (format === 'link') return formatLink(selection, linkText);
  return formatLines(format, selection);
}
