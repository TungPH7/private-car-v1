import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { routes } from '@/app/routes';
import { clearTokens, setTokens } from '@/lib/auth/token-storage';
import { renderWithRouter, screen } from '@/testing/render';

// The route table of the admin (PCAR-14): the sample pages of the template are gone, `/` opens the
// Holiday theme page (ADM-SET01), and the old paths of the sample pages land on the Not found page.

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return { router, ...renderWithRouter(router) };
}

describe('routes of the admin', () => {
  afterEach(() => {
    clearTokens();
  });

  it('sends / to the Holiday theme page, whose title is the one H1', async () => {
    setTokens({ accessToken: 'a', refreshToken: 'r' });

    const { router } = renderAt('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Holiday theme' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings/holiday-theme');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('renders the shell at / at once, so the first paint is never empty', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    renderAt('/');

    // The sidebar is there twice: in the page, and in the closed drawer of the mobile layout.
    expect(screen.getAllByRole('complementary', { name: 'Admin navigation' })[0]).toBeVisible();
    expect(warn).not.toHaveBeenCalled();
  });

  it('asks a visitor who is not signed in to sign in before the Holiday theme page', async () => {
    const { router } = renderAt('/settings/holiday-theme');

    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it.each([
    '/products',
    '/products/0193c1f4-7b9a-7a3c-8d2e-aa1c98dead01',
    '/admin',
    '/admin/products/0193c1f4-7b9a-7a3c-8d2e-aa1c98dead01/edit',
    '/about',
    '/profile',
  ])('shows the Not found page at %s, an old path of a sample page', async (path) => {
    setTokens({ accessToken: 'a', refreshToken: 'r' });

    renderAt(path);

    expect(await screen.findByRole('heading', { name: /Page not found/ })).toBeInTheDocument();
  });

  it('leaves no link to a sample page in the navigation', async () => {
    renderAt('/login');

    const [sidebar] = await screen.findAllByRole('complementary', { name: 'Admin navigation' });
    const navigation = sidebar?.querySelector('nav');
    const hrefs = [...(navigation?.querySelectorAll('a') ?? [])].map((link) =>
      link.getAttribute('href'),
    );
    expect(hrefs).toEqual(['/settings/holiday-theme']);
  });
});
