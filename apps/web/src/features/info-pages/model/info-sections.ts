import { type MarkdownBlock, type MarkdownSpan } from '~/lib/markdown/parse-markdown';

/** A part of a text: a heading, and the blocks under it. */
export interface TextPart {
  readonly title: MarkdownSpan[];
  readonly blocks: MarkdownBlock[];
}

/** A text cut at the headings of one level. */
export interface TextParts {
  /** The blocks before the first heading: the whole text when it has none. */
  readonly before: MarkdownBlock[];
  readonly parts: TextPart[];
}

/**
 * Cuts the text of About us or of How booking works at its headings (story "Giới thiệu và Cách đặt xe" of Epic PCAR-152;
 * AC6, AC7): at level 2, the lead and the sections of the page; at level 3, in the blocks of a section, its intro and its
 * rows. Every block is in one part, so a section with no `###` keeps all of its words, in `before`.
 */
export function splitByHeading(blocks: readonly MarkdownBlock[], level: 2 | 3): TextParts {
  const before: MarkdownBlock[] = [];
  const parts: TextPart[] = [];
  for (const block of blocks) {
    if (block.type === 'heading' && block.level === level) {
      parts.push({ title: block.children, blocks: [] });
    } else {
      (parts.at(-1)?.blocks ?? before).push(block);
    }
  }
  return { before, parts };
}
