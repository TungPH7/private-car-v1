import { useState } from 'react';

import { describe, expect, it } from 'vitest';

import { type ContentLocale } from '@/config/content-locales';
import { renderWithProviders, screen, within } from '@/testing/render';

import { MarkdownField } from './markdown-field';
import { MARKDOWN_MODE, type MarkdownMode } from './use-markdown-field';

// The field of the short Markdown (ADM-INFO02.5; AC19 of PCAR-152): its toolbar, and the preview that draws the text as
// the web does. In English, the test i18n.

function Field({ initial = '', locale = 'en' }: { initial?: string; locale?: ContentLocale }) {
  const [value, setValue] = useState(initial);
  const [mode, setMode] = useState<MarkdownMode>(MARKDOWN_MODE.write);
  return (
    <MarkdownField
      id="body"
      label="Content"
      hint="## is a section title."
      locale={locale}
      value={value}
      mode={mode}
      error={undefined}
      onMode={setMode}
      onChange={setValue}
    />
  );
}

function area() {
  return screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Content' });
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

function select(from: number, to: number) {
  area().focus();
  area().setSelectionRange(from, to);
}

describe('the toolbar', () => {
  it('AC19 writes the sign of a button around the text selected, and keeps it selected', async () => {
    const { user } = renderWithProviders(<Field initial="Free cancellation" />);
    select(0, 4);

    await user.click(button('Bold'));

    expect(area()).toHaveValue('**Free** cancellation');
    expect(area()).toHaveFocus();
    expect([area().selectionStart, area().selectionEnd]).toEqual([2, 6]);
  });

  it('AC19 has a button for each format, moved through with the arrows', async () => {
    const { user } = renderWithProviders(<Field />);
    const toolbar = screen.getByRole('toolbar', { name: 'Formatting' });

    expect(
      within(toolbar)
        .getAllByRole('button')
        .map((one) => one.getAttribute('aria-label')),
    ).toEqual(['Section title', 'Small title', 'Bold', 'List', 'Numbered list', 'Link']);
    await user.tab();
    expect(button('Section title')).toHaveFocus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(button('Bold')).toHaveFocus();
    await user.keyboard('{End}{ArrowRight}');
    expect(button('Section title')).toHaveFocus();
    // One stop of Tab: the next one is the mode, then the text.
    await user.tab();
    expect(button('Write')).toHaveFocus();
  });
});

describe('the preview', () => {
  async function preview(markdown: string, locale?: ContentLocale) {
    const { user } = renderWithProviders(
      <Field initial={markdown} {...(locale ? { locale } : {})} />,
    );
    await user.click(button('Preview'));
    return { user, shown: screen.getByRole('group', { name: 'Preview of the content' }) };
  }

  it('AC19 draws each format as the web does, with the name of the brand', async () => {
    const { shown } = await preview(
      '## About {brand}\n### Drivers\nWe are **safe**.\n\n> Quote\n\n- One\n- Two\n\n3. Three',
    );

    expect(within(shown).getByRole('heading', { level: 2 })).toHaveTextContent(/^About [^{]+$/);
    expect(within(shown).getByRole('heading', { level: 3 })).toHaveTextContent('Drivers');
    expect(within(shown).getByText('safe').tagName).toBe('STRONG');
    expect(within(shown).getByText('Quote').closest('blockquote')).toBeInTheDocument();
    expect(
      within(shown)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['One', 'Two', 'Three']);
    expect(shown.querySelector('ol')).toHaveAttribute('start', '3');
  });

  it('AC19 shows typed HTML as text, and runs none of it', async () => {
    const { shown } = await preview('<img src=x onerror="window.hacked = true"> <b>bold</b>');

    expect(shown).toHaveTextContent('<img src=x onerror="window.hacked = true"> <b>bold</b>');
    expect(shown.querySelector('img, b')).toBeNull();
    expect(window).not.toHaveProperty('hacked');
  });

  it('AC19 opens a link in a new tab: a path on the web in the language of the text, any other as typed', async () => {
    const { shown } = await preview(
      '[Us](/contact) [English](/en/faq) [Map](https://example.com/a) [Mail](mailto:a@example.com) [No](javascript:x)',
      'ja',
    );
    await screen.findByRole('link', { name: 'Us' });

    const links = within(shown).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'http://localhost:3000/ja/contact',
      'http://localhost:3000/en/faq',
      'https://example.com/a',
      'mailto:a@example.com',
    ]);
    for (const link of links) expect(link).toHaveAttribute('target', '_blank');
    expect(shown).toHaveTextContent('[No](javascript:x)');
  });

  it('says there is nothing to preview yet', async () => {
    const { shown } = await preview('  \n');

    expect(shown).toHaveTextContent('Nothing to preview yet.');
  });

  it('puts the toolbar out of use, and gives the text back as it was', async () => {
    const { user } = await preview('Text');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(button('Preview')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Bold')).toHaveAttribute('aria-disabled', 'true');
    await user.click(button('Bold'));

    await user.click(button('Write'));

    expect(area()).toHaveValue('Text');
  });
});
