import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders, screen } from '~/testing/render';

// The theme button of the header (USR-HOME01.4 of PCAR-8): it switches between Light and Dark from the theme the page
// shows, and stores the choice as the theme switch does (AC19). `useTheme` is stubbed; theme-provider.test.tsx and
// e2e/theme.spec.ts run the real next-themes.
const { setTheme } = vi.hoisted(() => ({ setTheme: vi.fn() }));
let resolvedTheme: string | undefined = 'light';
vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme, setTheme }),
}));

import { ThemeToggle } from './theme-toggle';

describe('<ThemeToggle />', () => {
  beforeEach(() => {
    setTheme.mockClear();
    resolvedTheme = 'light';
  });

  it('is a round ghost icon button of the design system', () => {
    renderWithProviders(<ThemeToggle />);

    const button = screen.getByRole('button');
    expect(button).toHaveClass('ld-iconbtn', 'ld-iconbtn--ghost');
    expect(button).toHaveAttribute('type', 'button');
  });

  it('takes the class its parent gives it, such as the one that hides it under 900 px', () => {
    renderWithProviders(<ThemeToggle className="only-wide" />);

    expect(screen.getByRole('button')).toHaveClass('ld-iconbtn', 'only-wide');
  });

  it('holds the moon and the sun, hidden from assistive technology: the CSS shows the one of the theme on screen', () => {
    renderWithProviders(<ThemeToggle />);

    const icons = screen.getByRole('button').querySelectorAll('svg');
    expect(icons).toHaveLength(2);
    for (const icon of icons) expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icons[0]).toHaveAttribute('data-icon', 'moon');
    expect(icons[1]).toHaveAttribute('data-icon', 'sun');
  });

  it('AC19 offers dark mode while the page is light, and stores Dark when pressed', async () => {
    const { user } = renderWithProviders(<ThemeToggle />);

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));

    expect(setTheme).toHaveBeenCalledWith('dark');
  });

  it('AC19 offers light mode while the page is dark, and stores Light when pressed', async () => {
    resolvedTheme = 'dark';
    const { user } = renderWithProviders(<ThemeToggle />);

    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }));

    expect(setTheme).toHaveBeenCalledWith('light');
  });

  it('names the button in the language of the page', () => {
    resolvedTheme = 'dark';
    renderWithProviders(<ThemeToggle />, { locale: 'vi' });

    expect(screen.getByRole('button', { name: 'Chuyển sang giao diện sáng' })).toBeVisible();
  });
});
