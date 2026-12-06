import { describe, expect, it } from 'vitest';

import { LanguageSwitcher } from '@/components/i18n/language-switcher';
import { renderWithProviders, screen } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

// The language control of the sign-in page (ADM-AUTH01.7): a .seg of the two languages of the admin, each button
// named in its own language.
describe('LanguageSwitcher', () => {
  it('offers both languages as buttons, the one in use pressed', () => {
    renderWithProviders(<LanguageSwitcher />);

    const group = screen.getByRole('group', { name: 'Language' });
    expect(group).toHaveClass('seg');
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('marks each name with its own language, for screen readers', () => {
    renderWithProviders(<LanguageSwitcher />);

    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('lang', 'en');
    expect(screen.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute('lang', 'vi');
  });

  it('puts Tiếng Việt first, as the design lists it', () => {
    renderWithProviders(<LanguageSwitcher />);

    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Tiếng Việt',
      'English',
    ]);
  });

  it('switches the language of the admin at once', async () => {
    const { user } = renderWithProviders(<LanguageSwitcher />);

    await user.click(screen.getByRole('button', { name: 'Tiếng Việt' }));

    expect(testI18n.language).toBe('vi');
    expect(await screen.findByRole('group', { name: 'Ngôn ngữ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
