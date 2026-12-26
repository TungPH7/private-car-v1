/**
 * The short Markdown of the information pages, read into a tree of data (docs/specs/PCAR-152/plan.md, "Markdown rút
 * gọn"): the copy of the reader of the web (apps/web/src/lib/markdown/parse-markdown.ts), so the preview of the form
 * (ADM-INFO02.5) shows what the web will. It also gives the links it met, which the rules of the form check (AC19).
 *
 * The web, the admin and the api read the same examples: `e2e/contract/markdown-examples.json`. Change a rule there
 * first, then in the three readers.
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

/** The target of a link as typed, and whether a link may go there. */
export interface MarkdownLinkTarget {
  target: string;
  accepted: boolean;
}

export interface MarkdownDocument {
  blocks: MarkdownBlock[];
  /** Every `[text](target)` that is no image, in the order of the text; a refused one is text in `blocks`. */
  links: MarkdownLinkTarget[];
}

type MarkdownList = Extract<MarkdownBlock, { type: 'list' }>;

const LINE_BREAK = /\r\n?|\n/;
const HEADING = /^(##|###) (.+)$/;
const BULLET = /^[-*] (.+)$/;
const NUMBERED = /^(\d{1,3})\. (.+)$/;
const QUOTE = /^> (.+)$/;

/** Reads a text into its blocks and its links, in order. */
export function readMarkdown(markdown: string): MarkdownDocument {
  const blocks: MarkdownBlock[] = [];
  const links: MarkdownLinkTarget[] = [];
  // The lines of the paragraph or the quote being read, and the list being read. At most one of them is open.
  let open: { type: 'paragraph' | 'quote'; lines: string[] } | undefined;
  let list: MarkdownList | undefined;

  const closeText = () => {
    if (open)
      blocks.push({ type: open.type, children: parseSpans(open.lines.join(' '), true, links) });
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
    list.items.push(parseSpans(text, true, links));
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
        children: parseSpans(title, true, links),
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
  return { blocks, links };
}

const BOLD = '**';
/** `[text](`, read from one position: the text holds no bracket, so a link starts at the nearest one. */
const LINK_TEXT = /\[([^[\]]*)\]\(/y;

/**
 * Reads the bold text, the links and the text between them of one block, and adds each link to `links`; inside bold
 * text, only links and text.
 */
function parseSpans(text: string, readsBold: true, links: MarkdownLinkTarget[]): MarkdownSpan[];
function parseSpans(
  text: string,
  readsBold: false,
  links: MarkdownLinkTarget[],
): (MarkdownText | MarkdownLink)[];
function parseSpans(text: string, readsBold: boolean, links: MarkdownLinkTarget[]): MarkdownSpan[] {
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
          spans.push({ type: 'strong', children: parseSpans(inside, false, links) });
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
          const accepted = isLinkTarget(href);
          if (!isImage) links.push({ target: href, accepted });
          // An image, and a link with a wrong target, are text as a whole, the signs in them too.
          if (!isImage && accepted) {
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
