import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders, screen } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { AccountMenu } from './account-menu';

function renderAccountMenu(onSignOut = vi.fn()) {
  return {
    onSignOut,
    ...renderWithProviders(
      <>
        <AccountMenu email="admin@example.com" onSignOut={onSignOut} isSigningOut={false} />
        <p>Outside</p>
      </>,
    ),
  };
}

function accountButton() {
  return screen.getByRole('button', { name: /Admin account/ });
}

describe('AccountMenu', () => {
  it('shows the account signed in, with the initial of its email (ADM-SET01.8)', () => {
    renderAccountMenu();

    const button = accountButton();
    expect(button).toHaveTextContent('A');
    expect(button).toHaveTextContent('admin@example.com');
    expect(button).toHaveAttribute('aria-haspopup', 'menu');
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens a menu of the languages and sign out, focus on its first item', async () => {
    const { user } = renderAccountMenu();

    await user.click(accountButton());

    expect(accountButton()).toHaveAttribute('aria-expanded', 'true');
    const items = screen.getAllByRole('menuitemradio');
    expect(items.map((item) => item.textContent)).toEqual(['Tiếng Việt', 'English']);
    expect(screen.getByRole('menuitemradio', { name: 'English' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument();
    expect(items[0]).toHaveFocus();
  });

  it('moves between the items with the arrow keys, round the ends', async () => {
    const { user } = renderAccountMenu();
    await user.click(accountButton());

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitemradio', { name: 'English' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitemradio', { name: 'Tiếng Việt' })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('menuitemradio', { name: 'Tiếng Việt' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus();
  });

  it('opens from the keyboard with the arrow keys', async () => {
    const { user } = renderAccountMenu();
    accountButton().focus();

    await user.keyboard('{ArrowUp}');

    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus();
  });

  it('closes on Esc and gives the focus back to the account block', async () => {
    const { user } = renderAccountMenu();
    await user.click(accountButton());

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(accountButton()).toHaveFocus();
  });

  it('closes when Tab leaves it', async () => {
    const { user } = renderAccountMenu();
    await user.click(accountButton());

    await user.keyboard('{Tab}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes on a click outside', async () => {
    const { user } = renderAccountMenu();
    await user.click(accountButton());

    await user.click(screen.getByText('Outside'));

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('switches the language of the admin at once', async () => {
    const { user } = renderAccountMenu();
    await user.click(accountButton());

    await user.click(screen.getByRole('menuitemradio', { name: 'Tiếng Việt' }));

    expect(testI18n.language).toBe('vi');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tài khoản quản trị/ })).toHaveFocus();
  });

  it('signs out', async () => {
    const { user, onSignOut } = renderAccountMenu();
    await user.click(accountButton());

    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));

    expect(onSignOut).toHaveBeenCalledOnce();
  });
});
