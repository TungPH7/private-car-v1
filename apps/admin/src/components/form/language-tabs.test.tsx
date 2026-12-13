import { useState } from 'react';

import { describe, expect, it } from 'vitest';

import { type LanguageTab, LanguageTabs } from '@/components/form/language-tabs';
import { act, renderWithProviders, screen } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

// The language tabs of the forms of ADM-ROUT02.16 and ADM-ROUT04.9: the Tabs pattern of ARIA, one tab per language of
// the web, each with its state mark.
const ENGLISH: LanguageTab = {
  value: 'en',
  code: 'EN',
  name: 'English',
  status: 'complete',
  statusLabel: 'Published',
};
const TABS: readonly LanguageTab[] = [
  ENGLISH,
  { value: 'vi', code: 'VI', name: 'Tiếng Việt', status: 'complete', statusLabel: 'Published' },
  { value: 'ko', code: 'KO', name: '한국어', status: 'incomplete', statusLabel: 'Draft' },
  { value: 'fr', code: 'FR', name: 'Français', status: 'incomplete', statusLabel: 'Draft' },
];

function Harness({
  tabs = TABS,
  initial = 'en',
}: {
  tabs?: readonly LanguageTab[];
  initial?: string;
}) {
  const [selected, setSelected] = useState(initial);
  return (
    <LanguageTabs
      label="Content by language"
      tabs={tabs}
      selected={selected}
      onSelect={setSelected}
      renderPanel={(tab) => <input aria-label={`Route name, ${tab.name}`} />}
    />
  );
}

function tab(name: RegExp) {
  return screen.getByRole('tab', { name });
}

describe('LanguageTabs', () => {
  it('is a named tablist with a tab per language, the selected one marked', () => {
    renderWithProviders(<Harness />);

    expect(screen.getByRole('tablist', { name: 'Content by language' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((element) => element.textContent)).toEqual([
      'EN',
      'VI',
      'KO',
      'FR',
    ]);
    expect(tab(/^English/)).toHaveAttribute('aria-selected', 'true');
    expect(tab(/^Tiếng Việt/)).toHaveAttribute('aria-selected', 'false');
  });

  it('names each tab with the full name of its language and its state', () => {
    renderWithProviders(
      <Harness
        tabs={[
          ENGLISH,
          {
            value: 'vi',
            code: 'VI',
            name: 'Tiếng Việt',
            status: 'complete',
            statusLabel: 'Published',
            invalid: true,
          },
        ]}
      />,
    );

    expect(screen.getByRole('tab', { name: 'English, Published' })).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: 'Tiếng Việt, Published, has errors' }),
    ).toBeInTheDocument();
  });

  it('shows the error mark on a tab with errors, even when it is not selected', () => {
    renderWithProviders(
      <Harness
        tabs={[
          ENGLISH,
          {
            value: 'ko',
            code: 'KO',
            name: '한국어',
            status: 'incomplete',
            statusLabel: 'Draft',
            invalid: true,
          },
        ]}
      />,
    );

    expect(tab(/^한국어/).querySelector('.tabs__mark--error')).not.toBeNull();
    expect(tab(/^English/).querySelector('.tabs__mark--complete')).not.toBeNull();
  });

  it('marks a complete tab with a tick and an incomplete one with an empty ring', () => {
    renderWithProviders(<Harness />);

    expect(tab(/^English/).querySelector('.tabs__mark--complete svg')).not.toBeNull();
    expect(tab(/^한국어/).querySelector('.tabs__mark--incomplete')).not.toBeNull();
  });

  it('ties each tab to its panel, which carries the language of its content', () => {
    renderWithProviders(<Harness />);

    const english = tab(/^English/);
    const panel = screen.getByRole('tabpanel', { name: /^English/ });
    expect(english).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveAttribute('aria-labelledby', english.id);
    expect(panel).toHaveAttribute('lang', 'en');
  });

  it('keeps every panel in the page, so a change of tab loses no text', async () => {
    const { user } = renderWithProviders(<Harness />);

    await user.type(screen.getByRole('textbox', { name: 'Route name, English' }), 'Hue to Hoi An');
    await user.click(tab(/^Tiếng Việt/));

    expect(screen.getByRole('tabpanel', { name: /^Tiếng Việt/ })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Route name, Tiếng Việt' })).toBeVisible();
    await user.click(tab(/^English/));
    expect(screen.getByRole('textbox', { name: 'Route name, English' })).toHaveValue(
      'Hue to Hoi An',
    );
  });

  it('shows only the panel of the selected tab', () => {
    renderWithProviders(<Harness initial="vi" />);

    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
    expect(screen.getByRole('tabpanel')).toHaveAttribute('lang', 'vi');
  });

  it('lets Tab reach only the selected tab (roving tabindex)', () => {
    renderWithProviders(<Harness />);

    expect(tab(/^English/)).toHaveAttribute('tabindex', '0');
    expect(tab(/^Tiếng Việt/)).toHaveAttribute('tabindex', '-1');
    expect(tab(/^한국어/)).toHaveAttribute('tabindex', '-1');
  });

  it('selects and focuses the next tab on ArrowRight', async () => {
    const { user } = renderWithProviders(<Harness />);
    await user.click(tab(/^English/));

    await user.keyboard('{ArrowRight}');

    expect(tab(/^Tiếng Việt/)).toHaveFocus();
    expect(tab(/^Tiếng Việt/)).toHaveAttribute('aria-selected', 'true');
    expect(tab(/^English/)).toHaveAttribute('aria-selected', 'false');
  });

  it('wraps from the last tab to the first on ArrowRight', async () => {
    const { user } = renderWithProviders(<Harness initial="fr" />);
    await user.click(tab(/^Français/));

    await user.keyboard('{ArrowRight}');

    expect(tab(/^English/)).toHaveFocus();
    expect(tab(/^English/)).toHaveAttribute('aria-selected', 'true');
  });

  it('selects and focuses the previous tab on ArrowLeft, wrapping from the first to the last', async () => {
    const { user } = renderWithProviders(<Harness initial="vi" />);
    await user.click(tab(/^Tiếng Việt/));

    await user.keyboard('{ArrowLeft}');
    expect(tab(/^English/)).toHaveFocus();
    expect(tab(/^English/)).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowLeft}');
    expect(tab(/^Français/)).toHaveFocus();
    expect(tab(/^Français/)).toHaveAttribute('aria-selected', 'true');
  });

  it('selects and focuses the first tab on Home and the last on End', async () => {
    const { user } = renderWithProviders(<Harness initial="vi" />);
    await user.click(tab(/^Tiếng Việt/));

    await user.keyboard('{End}');
    expect(tab(/^Français/)).toHaveFocus();
    expect(tab(/^Français/)).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Home}');
    expect(tab(/^English/)).toHaveFocus();
    expect(tab(/^English/)).toHaveAttribute('aria-selected', 'true');
  });

  it('leaves other keys to the page', async () => {
    const { user } = renderWithProviders(<Harness />);
    await user.click(tab(/^English/));

    await user.keyboard('{ArrowDown}');

    expect(tab(/^English/)).toHaveFocus();
    expect(tab(/^English/)).toHaveAttribute('aria-selected', 'true');
  });

  it('names the state "has errors" in the language of the admin', async () => {
    renderWithProviders(
      <Harness
        tabs={[
          {
            value: 'en',
            code: 'EN',
            name: 'English',
            status: 'complete',
            statusLabel: 'Đã đăng',
            invalid: true,
          },
        ]}
      />,
    );

    await act(async () => {
      await testI18n.changeLanguage('vi');
    });

    expect(
      await screen.findByRole('tab', { name: 'English, Đã đăng, có lỗi' }),
    ).toBeInTheDocument();
  });
});
