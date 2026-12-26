/**
 * The short Markdown of the information pages and the FAQ, read into a tree of data (docs/specs/PCAR-152/plan.md,
 * "Markdown rút gọn"): two levels of headings, lists of one level, quotes, paragraphs, bold text and links. Everything
 * else, such as HTML, an image or a sign with no pair, stays as text. `src/components/markdown.tsx` draws the tree.
 *
 * The preview of the admin and the link check of the api follow the same rules, and the three read the same examples:
 * `e2e/contract/markdown-examples.json`. Change a rule there first.
 *
 * The reader goes through the text once, from left to right: when a closing sign is missing it does not look for it
 * again, so the time grows with the length of the text and not faster (NFR8).
 */

export interface MarkdownText {
  type: 'text';
  text: string;
}

export interface MarkdownLink {
  type: 'link';
  /** As the admin typed it: a path of the web has no language yet. */
  href: string;
  text: string;
}

export interface MarkdownStrong {
  type: 'strong';
  children: (MarkdownText | MarkdownLink)[];
}

export type MarkdownSpan = MarkdownText | MarkdownLink | MarkdownStrong;

export type MarkdownBlock =
  | { type: 'heading'; level: 2 | 3; children: MarkdownSpan[] }
  | { type: 'paragraph'; children: MarkdownSpan[] }
  | { type: 'quote'; children: MarkdownSpan[] }
  | { type: 'list'; ordered: false; items: MarkdownSpan[][] }
  /** `start` is the number typed on the first item, so a list that goes on after a paragraph keeps its numbers. */
  | { type: 'list'; ordered: true; start: number; items: MarkdownSpan[][] };

type MarkdownList = Extract<MarkdownBlock, { type: 'list' }>;

const LINE_BREAK = /\r\n?|\n/;
const HEADING = /^(##|###) (.+)$/;
const BULLET = /^[-*] (.+)$/;
const NUMBERED = /^(\d{1,3})\. (.+)$/;
const QUOTE = /^> (.+)$/;

/** Reads a text into its blocks, in order. */
export function parseMarkdown(markdown: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  // The lines of the paragraph or the quote being read, and the list being read. At most one of them is open.
  let open: { type: 'paragraph' | 'quote'; lines: string[] } | undefined;
  let list: MarkdownList | undefined;

  const closeText = () => {
    if (open) blocks.push({ type: open.type, children: parseSpans(open.lines.join(' '), true) });
    open = undefined;
  };
  const addLine = (type: 'paragraph' | 'quote', line: string) => {
    list = undefined;
    if (open?.type !== type) {
      closeText();
      open = { type, lines: [] };
    }
    open.lines.push(line);
  };
  const addItem = (next: MarkdownList, text: string) => {
    closeText();
    if (list?.ordered !== next.ordered) {
      list = next;
      blocks.push(list);
    }
    list.items.push(parseSpans(text, true));
  };

  for (const rawLine of markdown.split(LINE_BREAK)) {
    const line = rawLine.trim();
    if (line === '') {
      // Blank lines end a paragraph or a quote, not a list: its items may stand apart.
      closeText();
      continue;
    }

    const [, signs, title] = HEADING.exec(line) ?? [];
    if (signs !== undefined && title !== undefined) {
      closeText();
      list = undefined;
      blocks.push({
        type: 'heading',
        level: signs.length === 2 ? 2 : 3,
        children: parseSpans(title, true),
      });
      continue;
    }

    const [, bullet] = BULLET.exec(line) ?? [];
    if (bullet !== undefined) {
      addItem({ type: 'list', ordered: false, items: [] }, bullet);
      continue;
    }

    const [, number, numbered] = NUMBERED.exec(line) ?? [];
    if (number !== undefined && numbered !== undefined) {
      addItem({ type: 'list', ordered: true, start: Number(number), items: [] }, numbered);
      continue;
    }

    const [, quoted] = QUOTE.exec(line) ?? [];
    if (quoted !== undefined) addLine('quote', quoted);
    else addLine('paragraph', line);
  }
  closeText();
  return blocks;
}

const BOLD = '**';
/** `[text](`, read from one position: the text holds no bracket, so a link starts at the nearest one. */
const LINK_TEXT = /\[([^[\]]*)\]\(/y;

/** Reads the bold text, the links and the text between them of one block; inside bold text, only links and text. */
function parseSpans(text: string, readsBold: true): MarkdownSpan[];
function parseSpans(text: string, readsBold: false): (MarkdownText | MarkdownLink)[];
function parseSpans(text: string, readsBold: boolean): MarkdownSpan[] {
  const spans: MarkdownSpan[] = [];
  // Up to here the text is in `spans`; from here to the next span it is plain.
  let written = 0;
  // Once a closing sign is missing it is missing for the rest of the block, so nothing looks for it again.
  let boldMayClose = readsBold;
  let targetMayClose = true;

  const writeTextUntil = (end: number) => {
    if (end > written) spans.push({ type: 'text', text: text.slice(written, end) });
    written = end;
  };

  let at = 0;
  while (at < text.length) {
    if (boldMayClose && text.startsWith(BOLD, at)) {
      const end = text.indexOf(BOLD, at + BOLD.length);
      if (end !== -1) {
        const inside = text.slice(at + BOLD.length, end);
        // With nothing in it, the signs stay as text.
        if (inside.trim() !== '') {
          writeTextUntil(at);
          spans.push({ type: 'strong', children: parseSpans(inside, false) });
          written = end + BOLD.length;
        }
        at = end + BOLD.length;
        continue;
      }
      boldMayClose = false;
    }

    if (targetMayClose && text[at] === '[') {
      LINK_TEXT.lastIndex = at;
      const label = LINK_TEXT.exec(text)?.[1] ?? '';
      if (label.trim() !== '') {
        const targetStart = LINK_TEXT.lastIndex;
        const end = text.indexOf(')', targetStart);
        if (end !== -1) {
          const href = text.slice(targetStart, end);
          const isImage = text[at - 1] === '!';
          // An image, and a link with a wrong target, are text as a whole, the signs in them too.
          if (!isImage && isLinkTarget(href)) {
            writeTextUntil(at);
            spans.push({ type: 'link', href, text: label });
            written = end + 1;
          }
          at = end + 1;
          continue;
        }
        targetMayClose = false;
      }
    }
    at += 1;
  }
  writeTextUntil(text.length);
  return spans;
}

/** Spaces, quotes, angle brackets and the backslash: never in the target of a link. */
const FORBIDDEN_IN_TARGET = /[\s'"<>\\]/;
const PATH_TARGET = /^\/(?!\/)/;
/** A host, then maybe a port, and no user name before it. */
const HTTPS_TARGET = /^https:\/\/[^/?#@:]+(?::\d{1,5})?(?:[/?#]|$)/;
const MAILTO_TARGET = /^mailto:[\w.+-]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/i;

/**
 * Whether a link may go to this target: a path of the web, an `https://` page with no user name in it, or `mailto:` and
 * one address.
 */
export function isLinkTarget(target: string): boolean {
  if (FORBIDDEN_IN_TARGET.test(target)) return false;
  return PATH_TARGET.test(target) || HTTPS_TARGET.test(target) || MAILTO_TARGET.test(target);
}
