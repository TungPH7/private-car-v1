import { Fragment, type ReactNode } from 'react';

import { isLocale } from '~/config/i18n';
import { Link } from '~/i18n/navigation';
import { fillBrand } from '~/lib/markdown/fill-brand';
import { type MarkdownBlock, type MarkdownSpan } from '~/lib/markdown/parse-markdown';

interface MarkdownProps {
  /** What `parseMarkdown()` returned, or some of its blocks. */
  blocks: MarkdownBlock[];
  /** The name of the brand, written where a text says `{brand}`. */
  brand: string;
  /** Gives each H2 its `sectionId()`, for a table of contents. Only for one text of a page, as ids must not repeat. */
  numberSections?: boolean;
}

/** The id of a section by its number, from 1: a title in Korean or Japanese makes no short id of its own. */
export function sectionId(number: number): string {
  return `section-${number}`;
}

/**
 * Draws the short Markdown of an information page (AC2 of PCAR-152), inside an element with `ld-prose` or one of its
 * own style. A component of the server: the visitor gets its HTML and no code. Every text is a text node of React, so
 * typed HTML shows as text.
 */
export function Markdown({ blocks, brand, numberSections = false }: MarkdownProps) {
  const sections = blocks.filter((block) => block.type === 'heading' && block.level === 2);
  const draw = (spans: MarkdownSpan[]) => drawSpans(spans, brand);

  // The blocks of a text have no id and never change place, so their index is their key.
  return blocks.map((block, index) => {
    switch (block.type) {
      case 'heading': {
        if (block.level === 3) return <h3 key={index}>{draw(block.children)}</h3>;
        const id = numberSections ? sectionId(sections.indexOf(block) + 1) : undefined;
        return (
          <h2 key={index} id={id}>
            {draw(block.children)}
          </h2>
        );
      }
      case 'paragraph':
        return <p key={index}>{draw(block.children)}</p>;
      case 'quote':
        return (
          <blockquote key={index}>
            <p>{draw(block.children)}</p>
          </blockquote>
        );
      case 'list': {
        const items = block.items.map((item, itemIndex) => <li key={itemIndex}>{draw(item)}</li>);
        if (!block.ordered) return <ul key={index}>{items}</ul>;
        return (
          <ol key={index} start={block.start === 1 ? undefined : block.start}>
            {items}
          </ol>
        );
      }
    }
  });
}

/** The words of one heading of `parseMarkdown()`, for a page that draws the heading itself. */
export function MarkdownTitle({ spans, brand }: { spans: MarkdownSpan[]; brand: string }) {
  return drawSpans(spans, brand);
}

function drawSpans(spans: MarkdownSpan[], brand: string): ReactNode {
  return spans.map((span, index) => {
    switch (span.type) {
      case 'text':
        return <Fragment key={index}>{fillBrand(span.text, brand)}</Fragment>;
      case 'strong':
        return <strong key={index}>{drawSpans(span.children, brand)}</strong>;
      case 'link':
        return (
          <TargetLink key={index} target={span.href}>
            {fillBrand(span.text, brand)}
          </TargetLink>
        );
    }
  });
}

/** A path that already starts with a language: `/en`, `/en/faq`, `/en?a=1`. */
const FIRST_SEGMENT = /^\/([^/?#]*)(.*)$/;

/** A path of the web opens in the language of the page, unless it names one itself; any other target stays as typed. */
function TargetLink({ target, children }: { target: string; children: ReactNode }) {
  const [, segment, rest] = FIRST_SEGMENT.exec(target) ?? [];
  if (segment === undefined || rest === undefined) return <a href={target}>{children}</a>;
  if (!isLocale(segment)) return <Link href={target}>{children}</Link>;
  return (
    <Link href={rest.startsWith('/') ? rest : `/${rest}`} locale={segment}>
      {children}
    </Link>
  );
}
