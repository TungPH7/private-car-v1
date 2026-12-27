import { describe, expect, it } from 'vitest';

import { formatMarkdown, MARKDOWN_FORMATS } from './markdown-format';
import { readMarkdown } from './parse-markdown';

// What a button of the Markdown toolbar does (ADM-INFO02.5): the text, with the selection between | and |.

const LINK_TEXT = 'text';

/** Reads "a |b| c" as a text and its selection; one | is the caret alone. */
function read(marked: string) {
  const [before = '', selected = '', after] = marked.split('|');
  if (after === undefined)
    return { text: before + selected, start: before.length, end: before.length };
  return {
    text: before + selected + after,
    start: before.length,
    end: before.length + selected.length,
  };
}

function format(name: (typeof MARKDOWN_FORMATS)[number], marked: string): string {
  const { text, start, end } = formatMarkdown(name, read(marked), LINK_TEXT);
  const selection = start === end ? '|' : `|${text.slice(start, end)}|`;
  return text.slice(0, start) + selection + text.slice(end);
}

describe('formatMarkdown', () => {
  it.each([
    ['heading', 'One\nTw|o\nThree', 'One\n## Tw|o\nThree'],
    ['heading', '|', '## |'],
    ['heading', '### Tw|o', '## Tw|o'],
    ['heading', '## Tw|o', 'Tw|o'],
    ['subheading', '## Tw|o', '### Tw|o'],
    ['subheading', '- Tw|o', '### Tw|o'],
    // A caret inside the sign that goes stays in its line.
    ['heading', 'One\n#|# Two', 'One\n|Two'],
  ] as const)('%s makes %j into %j', (name, before, after) => {
    expect(format(name, before)).toBe(after);
  });

  it.each([
    ['bullets', 'Fuel|', '- Fuel|'],
    ['bullets', '|Fuel\nTolls|', '|- Fuel\n- Tolls|'],
    ['bullets', '|- Fuel\n* Tolls|', '|Fuel\nTolls|'],
    ['bullets', '|- Fuel\nTolls|', '|- Fuel\n- Tolls|'],
    ['bullets', '|1. Fuel\n2. Tolls|', '|- Fuel\n- Tolls|'],
    ['numbers', '|Ask\n\nGo|', '|1. Ask\n\n2. Go|'],
    ['numbers', '|1. Ask\n2. Go|', '|Ask\nGo|'],
  ] as const)('%s makes %j into %j', (name, before, after) => {
    expect(format(name, before)).toBe(after);
  });

  it.each([
    ['a |fixed| price', 'a **|fixed|** price'],
    ['a **|fixed|** price', 'a |fixed| price'],
    ['a |**fixed**| price', 'a |fixed| price'],
    ['a | price', 'a **|** price'],
  ])('bold makes %j into %j', (before, after) => {
    expect(format('bold', before)).toBe(after);
  });

  it.each([
    ['see |our FAQ|', 'see [our FAQ](|https://|)'],
    ['see |', 'see [text](|https://|)'],
  ])('link makes %j into %j, with the target selected to type over', (before, after) => {
    expect(format('link', before)).toBe(after);
  });

  it('writes signs that the reader of the web takes', () => {
    const types = MARKDOWN_FORMATS.map((name) => {
      const { text, start, end } = formatMarkdown(
        name,
        { text: 'Word', start: 0, end: 4 },
        LINK_TEXT,
      );
      // The target of a new link is typed over; as it comes, the form refuses it.
      const typed = name === 'link' ? text.slice(0, start) + '/faq' + text.slice(end) : text;
      const block = readMarkdown(typed).blocks[0];
      if (block?.type === 'heading') return `h${String(block.level)}`;
      if (block?.type === 'list') return block.ordered ? 'ol' : 'ul';
      return block?.children[0]?.type;
    });

    expect(types).toEqual(['h2', 'h3', 'strong', 'ul', 'ol', 'link']);
  });
});
