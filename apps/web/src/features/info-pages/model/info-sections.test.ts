// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { splitByHeading } from '~/features/info-pages/model/info-sections';
import { type MarkdownBlock, parseMarkdown } from '~/lib/markdown/parse-markdown';

// The parts of the text of About us and How booking works (AC6, AC7 of Epic PCAR-152): the lead before the first `##`,
// the sections, and the rows of a section by `###`. No word of the admin may get lost.

/** The words of each part, for a reader of the test. */
function outline({ before, parts }: ReturnType<typeof splitByHeading>) {
  const textOf = (blocks: readonly MarkdownBlock[]) =>
    JSON.stringify(blocks).match(/"text":"[^"]*"/g) ?? [];
  const words = (blocks: readonly MarkdownBlock[]) =>
    textOf(blocks).map((text) => text.slice('"text":"'.length, -1));
  return {
    before: words(before),
    parts: parts.map(({ title, blocks }) => [
      ...words([{ type: 'paragraph', children: title }]),
      words(blocks),
    ]),
  };
}

const HOW = [
  'Lead.',
  '## Steps',
  '### One',
  'Text one.',
  '### Two',
  'Text two.',
  '## Send us',
  'Intro.',
  '### Date',
  'The day.',
].join('\n');

describe('splitByHeading', () => {
  it('AC6 cuts a text at each ##: the lead, then each section with its blocks, ### included', () => {
    expect(outline(splitByHeading(parseMarkdown(HOW), 2))).toEqual({
      before: ['Lead.'],
      parts: [
        ['Steps', ['One', 'Text one.', 'Two', 'Text two.']],
        ['Send us', ['Intro.', 'Date', 'The day.']],
      ],
    });
  });

  it('AC7 cuts a section at each ###: the text before the first one, then each row', () => {
    const [, sendUs] = splitByHeading(parseMarkdown(HOW), 2).parts;

    expect(outline(splitByHeading(sendUs?.blocks ?? [], 3))).toEqual({
      before: ['Intro.'],
      parts: [['Date', ['The day.']]],
    });
  });

  it('AC7 keeps every block of a section with no ### before the first row, so no word is lost', () => {
    const blocks = parseMarkdown('First.\n\n- item\n\n> quote\n\nLast.');

    expect(splitByHeading(blocks, 3)).toEqual({ before: blocks, parts: [] });
  });

  it('keeps a heading with nothing under it, and a ### before the first ##', () => {
    expect(outline(splitByHeading(parseMarkdown('### Early\n## Empty\n## Last'), 2))).toEqual({
      before: ['Early'],
      parts: [
        ['Empty', []],
        ['Last', []],
      ],
    });
  });

  it('gives nothing for an empty text', () => {
    expect(splitByHeading(parseMarkdown(''), 2)).toEqual({ before: [], parts: [] });
  });
});
