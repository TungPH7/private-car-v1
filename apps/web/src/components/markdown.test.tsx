import { type ComponentProps } from 'react';

import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { type Locale } from '~/config/i18n';
import { parseMarkdown } from '~/lib/markdown/parse-markdown';
import { markdownExamples } from '~/testing/markdown-examples';

import { Markdown as MarkdownBlocks } from './markdown';

const BRAND = 'Lantern Drivers';

/** The component on a page in one language, whose links it writes. */
function Markdown({
  locale,
  ...props
}: { locale: Locale } & ComponentProps<typeof MarkdownBlocks>) {
  return (
    <NextIntlClientProvider locale={locale} messages={{}}>
      <MarkdownBlocks {...props} />
    </NextIntlClientProvider>
  );
}

const html = (markdown: string) =>
  renderToStaticMarkup(<Markdown blocks={parseMarkdown(markdown)} brand={BRAND} locale="en" />);

describe('Markdown (AC2 of PCAR-152)', () => {
  it('draws headings, paragraphs, lists, a quote, bold text and a link as their own elements', () => {
    render(
      <Markdown
        blocks={parseMarkdown(
          '## Prices\n### Per car\nOne **fixed** price.\n- Fuel\n- Tolls\n\n1. Ask\n2. Go\n> We know the road.',
        )}
        brand={BRAND}
        locale="en"
      />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Prices' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Per car' })).toBeInTheDocument();
    expect(screen.getByText('fixed').tagName).toBe('STRONG');
    const [dots, numbers] = screen.getAllByRole('list');
    expect(dots?.tagName).toBe('UL');
    expect(numbers?.tagName).toBe('OL');
    expect(within(dots as HTMLElement).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('blockquote')).toHaveTextContent('We know the road.');
  });

  it('starts a numbered list at the number of its first item, and writes no number for a list from 1', () => {
    expect(html('Any app.\n3. Go')).toContain('<ol start="3">');
    expect(html('1. Ask')).toContain('<ol><li>Ask</li></ol>');
  });

  it('shows typed HTML as text, and makes no element of it', () => {
    const page = html('<script>alert(1)</script> <img src=x onerror=alert(1)>');

    expect(page).toBe(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt; &lt;img src=x onerror=alert(1)&gt;</p>',
    );
  });

  it.each([
    ['/faq', 'vi', '/vi/faq'],
    ['/routes/da-nang-hoi-an?car=7#prices', 'ko', '/ko/routes/da-nang-hoi-an?car=7#prices'],
    ['/', 'fr', '/fr'],
    ['/#top', 'fr', '/fr#top'],
    ['/en/faq', 'vi', '/en/faq'],
    ['/en', 'vi', '/en'],
    ['/en?a=1', 'vi', '/en?a=1'],
    // Not a language: only the start of a word looks like one.
    ['/english', 'vi', '/vi/english'],
    ['https://example.test/vi', 'en', 'https://example.test/vi'],
    ['mailto:hello@example.test', 'en', 'mailto:hello@example.test'],
  ] as const)('links %s of the text to %3$s on a page in %s', (target, locale, href) => {
    render(<Markdown blocks={parseMarkdown(`[Go](${target})`)} brand={BRAND} locale={locale} />);

    expect(screen.getByRole('link', { name: 'Go' })).toHaveAttribute('href', href);
  });

  it('has no element with a target the reader refused, for every shared example', () => {
    for (const { markdown, links } of markdownExamples.examples) {
      const { container, unmount } = render(
        <Markdown blocks={parseMarkdown(markdown)} brand={BRAND} locale="en" />,
      );

      expect(container.querySelectorAll('a')).toHaveLength(
        links.filter((link) => link.accepted).length,
      );
      expect(container.querySelectorAll('script, img, b, code, table')).toHaveLength(0);
      unmount();
    }
  });

  describe('{brand}', () => {
    it('is the name of the brand in every text, the text of a link and bold text too', () => {
      expect(html('## {brand}\n{brand} and **{brand}** and [{brand}](/about)')).toBe(
        `<h2>${BRAND}</h2><p>${BRAND} and <strong>${BRAND}</strong> and <a href="/en/about">${BRAND}</a></p>`,
      );
    });

    it('stays as typed in the target of a link', () => {
      render(<Markdown blocks={parseMarkdown('[Go](/a/{brand})')} brand={BRAND} locale="en" />);

      expect(screen.getByRole('link', { name: 'Go' })).toHaveAttribute('href', '/en/a/{brand}');
    });

    it.each([
      '**Bold** cars',
      '[Cars](https://evil.test)',
      '## Cars',
      '- Cars',
      '<b>Cars</b>',
      "$& $' cars",
    ])('writes a brand of %j as it is, with no format and no link', (brand) => {
      const { container } = render(
        <Markdown blocks={parseMarkdown('{brand}')} brand={brand} locale="en" />,
      );

      expect(container.querySelector('p')?.textContent).toBe(brand);
      expect(container.querySelectorAll('p > *')).toHaveLength(0);
    });
  });

  describe('sections', () => {
    const blocks = parseMarkdown('## 예약\n### Not a section\n## Prices');

    it('numbers the H2 of a page with a table of contents, whatever their language', () => {
      render(<Markdown blocks={blocks} brand={BRAND} locale="ko" numberSections />);

      expect(screen.getAllByRole('heading').map((heading) => heading.id)).toEqual([
        'section-1',
        '',
        'section-2',
      ]);
    });

    it('gives no id otherwise, so several texts on one page do not repeat one', () => {
      const { container } = render(<Markdown blocks={blocks} brand={BRAND} locale="ko" />);

      expect(container.querySelectorAll('[id]')).toHaveLength(0);
    });
  });
});
