import { createMemoryRouter, Outlet } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RootRouteError, RouteError } from '@/app/routes/route-error';
import { renderWithRouter, screen } from '@/testing/render';

// The ErrorBoundary of the routes: the page of a failed render, and "Try again" that renders the route again.

let shouldCrash = true;
function Bomb() {
  if (shouldCrash) throw new Error('boom-in-route');
  return <p>page content</p>;
}

function Frame() {
  return (
    <div data-testid="frame">
      <Outlet />
    </div>
  );
}

describe('RouteError', () => {
  beforeEach(() => {
    shouldCrash = true;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('shows the failed page inside the frame, and renders the page again on "Try again"', async () => {
    const router = createMemoryRouter(
      [
        {
          Component: Frame,
          children: [{ ErrorBoundary: RouteError, children: [{ path: '/', Component: Bomb }] }],
        },
      ],
      { initialEntries: ['/'] },
    );
    const { user } = renderWithRouter(router);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Something went wrong' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('frame')).toContainElement(screen.getByRole('alert'));
    expect(screen.queryByText('boom-in-route')).not.toBeInTheDocument();

    shouldCrash = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('page content')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('stands alone at the root of the table, where the frame is gone too', async () => {
    const router = createMemoryRouter(
      [{ ErrorBoundary: RootRouteError, children: [{ path: '/', Component: Bomb }] }],
      { initialEntries: ['/'] },
    );
    renderWithRouter(router);

    expect(await screen.findByRole('main')).toContainElement(screen.getByRole('alert'));
  });
});
