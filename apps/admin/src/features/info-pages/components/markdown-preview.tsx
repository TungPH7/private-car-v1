import { type ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import { type ContentLocale, isContentLocale } from '@/config/content-locales';
import { useWebUrl } from '@/config/use-runtime-config';
import { useBrandName } from '@/features/site-settings/api/get-site-settings';

import { type MarkdownBlock, type MarkdownSpan, readMarkdown } from '../model/parse-markdown';
import styles from './markdown-preview.module.css';

/** What the admin types where the name of the brand goes, as the web fills it (fill-brand.ts of the web). */
const BRAND_PLACEHOLDER = '{brand}';
/** The first part of a path of the web: its language, unless it has none. */
const FIRST_SEGMENT = /^\/([^/?#]*)/;

/** What the texts and the links of a preview need besides the text itself. */
interface PreviewContext {
  brand: string;
  locale: ContentLocale;
  webUrl: string | null;
}

/**
 * Where a link of the preview goes: a path to that page of the web, in the language of the text unless it names one,
 * and any other target as typed. Undefined for a path where the admin knows no web.
 */
function hrefOf(target: string, { locale, webUrl }: PreviewContext): string | undefined {
  const segment = FIRST_SEGMENT.exec(target)?.[1];
  if (segment === undefined) return target;
  if (webUrl === null) return undefined;
  return new URL(isContentLocale(segment) ? target : `/${locale}${target}`, webUrl).href;
}

function drawSpans(spans: readonly MarkdownSpan[], context: PreviewContext): ReactNode {
  const fill = (text: string) => text.replaceAll(BRAND_PLACEHOLDER, () => context.brand);
  return spans.map((span, index) => {
    switch (span.type) {
      case 'text':
        return fill(span.text);
      case 'strong':
        return <strong key={index}>{drawSpans(span.children, context)}</strong>;
      case 'link':
        return (
          <a key={index} href={hrefOf(span.href, context)} target="_blank" rel="noreferrer">
            {fill(span.text)}
          </a>
        );
    }
  });
}

function drawBlock(block: MarkdownBlock, key: number, context: PreviewContext): ReactNode {
  switch (block.type) {
    case 'heading': {
      const Heading = `h${block.level}` as const;
      return <Heading key={key}>{drawSpans(block.children, context)}</Heading>;
    }
    case 'paragraph':
      return <p key={key}>{drawSpans(block.children, context)}</p>;
    case 'quote':
      return (
        <blockquote key={key}>
          <p>{drawSpans(block.children, context)}</p>
        </blockquote>
      );
    case 'list': {
      const items = block.items.map((item, index) => (
        <li key={index}>{drawSpans(item, context)}</li>
      ));
      if (!block.ordered) return <ul key={key}>{items}</ul>;
      return (
        <ol key={key} start={block.start}>
          {items}
        </ol>
      );
    }
  }
}

interface MarkdownPreviewProps {
  markdown: string;
  locale: ContentLocale;
}

// "Xem trước" of ADM-INFO02.5: the text cut by the same rules as on the web, its elements built by React, so typed HTML
// shows as text and never runs (NFR8).
export function MarkdownPreview({ markdown, locale }: MarkdownPreviewProps) {
  const { t } = useTranslation('info-pages');
  const context: PreviewContext = { brand: useBrandName(), locale, webUrl: useWebUrl() };
  const { blocks } = readMarkdown(markdown);

  return (
    <div className={styles['preview']} role="group" aria-label={t('markdown.previewLabel')}>
      {blocks.length === 0 ? (
        <p className={styles['empty']}>{t('markdown.previewEmpty')}</p>
      ) : (
        // The blocks of a text have no id and never change place, so their index is their key.
        blocks.map((block, index) => drawBlock(block, index, context))
      )}
    </div>
  );
}
