import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders, screen } from '~/testing/render';

// The theme switch of the web (USR-HOME01.20 of PCAR-8): Light, Dark and Same as device in an ld-seg. next-themes needs
// localStorage and matchMedia of a real browser, so `useTheme` is stubbed here; theme-provider.test.tsx runs the real
// library, and e2e/theme.spec.ts the whole page (AC18, AC19).
const { setTheme } = vi.hoisted(() => ({ setTheme: vi.fn() }));
let currentTheme: string | undefined = 'system';
vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: currentTheme, setTheme }),
}));

import { ThemeSwitcher } from './theme-switcher';

describe('<ThemeSwitcher />', () => {
  beforeEach(() => {
    setTheme.mockClear();
    currentTheme = 'system';
  });

  it('is a group named "Theme", drawn as the segmented control of the design system', () => {
    renderWithProviders(<ThemeSwitcher />);

    const group = screen.getByRole('group', { name: 'Theme' });
    expect(group).toHaveClass('ld-seg');
  });

  it('offers Light, Dark and Same as device, in that order, as icon buttons', () => {
    renderWithProviders(<ThemeSwitcher />);

    const buttons = screen.getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Light',
      'Dark',
      'Same as device',
    ]);
    for (const button of buttons) {
      expect(button).toHaveClass('ld-seg__btn');
      expect(button).toHaveAttribute('type', 'button');
      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('AC19 marks the stored choice as pressed, Same as device by default', () => {
    renderWithProviders(<ThemeSwitcher />);

    expect(screen.getByRole('button', { name: 'Same as device', pressed: true })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Light', pressed: false })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Dark', pressed: false })).toBeVisible();
  });

  it('AC19 marks Dark as pressed when the visitor chose Dark', () => {
    currentTheme = 'dark';
    renderWithProviders(<ThemeSwitcher />);

    expect(screen.getByRole('button', { name: 'Dark', pressed: true })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Same as device', pressed: false })).toBeVisible();
  });

  it.each([
    ['Light', 'light'],
    ['Dark', 'dark'],
    ['Same as device', 'system'],
  ])('AC19 stores %s when the visitor picks it', async (name, value) => {
    const { user } = renderWithProviders(<ThemeSwitcher />);

    await user.click(screen.getByRole('button', { name }));

    expect(setTheme).toHaveBeenCalledWith(value);
  });

  it('names the group and the buttons in the language of the page', () => {
    renderWithProviders(<ThemeSwitcher />, { locale: 'vi' });

    const group = screen.getByRole('group', { name: 'Giao diện' });
    expect(group).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sáng' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Tối' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Theo thiết bị' })).toBeVisible();
  });
});
