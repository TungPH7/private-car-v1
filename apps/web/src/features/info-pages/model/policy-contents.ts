import { sectionId } from '~/components/markdown';
import { fillBrand } from '~/lib/markdown/fill-brand';
import { type MarkdownBlock, type MarkdownSpan } from '~/lib/markdown/parse-markdown';

/** A row of the table of contents: the id of a section of the text, and its title. */
export interface ContentsRow {
  readonly id: string;
  readonly title: string;
}

/** The words of a title, its bold text and links left out as such, with the name of the brand. */
function plainText(spans: readonly MarkdownSpan[], brand: string): string {
  return spans
    .map((span) =>
      span.type === 'strong' ? plainText(span.children, brand) : fillBrand(span.text, brand),
    )
    .join('');
}

/**
 * The table of contents of a policy (USR-INFO05.4 of Epic PCAR-152; AC1): a row for each `##` of its text, in order, by
 * the id `Markdown` gives it with `numberSections`. None for a text with no `##`.
 */
export function policyContents(blocks: readonly MarkdownBlock[], brand: string): ContentsRow[] {
  return blocks
    .flatMap((block) => (block.type === 'heading' && block.level === 2 ? [block.children] : []))
    .map((title, index) => ({ id: sectionId(index + 1), title: plainText(title, brand) }));
}
