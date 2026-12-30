import { createMemoryRouter, Link, useNavigate } from 'react-router';
import { describe, expect, it } from 'vitest';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { useUnsavedGuard } from '@/components/form/use-unsaved-guard';
import { paths } from '@/config/paths';
import { act, renderWithRouter, screen } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

// Leaving a page with unsaved changes asks first (ADM-INFO02.1, .9 of PCAR-152): inside the admin with the dialog of
// the app, and out of it with the question of the browser.
function EditPage({ unsaved, ownPath }: { unsaved: boolean; ownPath?: string }) {
  const navigate = useNavigate();
  return (
    <>
      <h1>Edit</h1>
      <Link to="/list">Back to the list</Link>
      <Link to="/edit?tab=vi#title">Go to the wrong field</Link>
      <button type="button" onClick={() => void navigate(paths.login.getHref())}>
        Session ended
      </button>
      <ConfirmDialog {...useUnsavedGuard(unsaved, ownPath)} />
    </>
  );
}

function renderPage(unsaved: boolean) {
  const page = (dirty: boolean) => [
    { path: '/list', element: <h1>List</h1> },
    { path: '/edit', element: <EditPage unsaved={dirty} /> },
    { path: paths.login.path, element: <h1>Sign in</h1> },
  ];
  const router = createMemoryRouter(page(unsaved), { initialEntries: ['/list', '/edit'] });
  return { router, ...renderWithRouter(router) };
}

/** Whether the browser would ask before it closes or reloads the page. */
function asksOnUnload(): boolean {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

const question = () => screen.queryByRole('alertdialog', { name: 'Discard unsaved changes?' });

describe('useUnsavedGuard', () => {
  it('lets a page with nothing to save go', async () => {
    const { user } = renderPage(false);

    await user.click(screen.getByRole('link', { name: 'Back to the list' }));

    expect(screen.getByRole('heading', { name: 'List' })).toBeInTheDocument();
    expect(asksOnUnload()).toBe(false);
  });

  it('asks before a link leaves the page, and stays with the focus where it was', async () => {
    const { user } = renderPage(true);
    const link = screen.getByRole('link', { name: 'Back to the list' });

    await user.click(link);
    expect(question()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stay' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Stay' }));

    expect(question()).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Edit' })).toBeInTheDocument();
    expect(link).toHaveFocus();
  });

  it('leaves for the page asked for when the changes may go', async () => {
    const { user } = renderPage(true);

    await user.click(screen.getByRole('link', { name: 'Back to the list' }));
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));

    expect(await screen.findByRole('heading', { name: 'List' })).toBeInTheDocument();
  });

  it('asks on the Back button of the browser too', async () => {
    const { router } = renderPage(true);

    await act(async () => {
      await router.navigate(-1);
    });

    expect(question()).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/edit');
  });

  it('does not ask for a move inside the page, such as a link of the error summary', async () => {
    const { user, router } = renderPage(true);

    await user.click(screen.getByRole('link', { name: 'Go to the wrong field' }));

    expect(question()).not.toBeInTheDocument();
    expect(router.state.location.hash).toBe('#title');
  });

  it('does not hold back the sign-in page when the session has ended', async () => {
    const { user } = renderPage(true);

    await user.click(screen.getByRole('button', { name: 'Session ended' }));

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('lets a form move to its own page, as one whose item was just added and typed in meanwhile', async () => {
    const router = createMemoryRouter(
      [
        { path: '/list', element: <h1>List</h1> },
        { path: '/items/:id', element: <EditPage unsaved ownPath="/items/7" /> },
      ],
      { initialEntries: ['/items/new'] },
    );
    const { user } = renderWithRouter(router);

    await act(() => router.navigate('/items/7', { replace: true }));
    expect(question()).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/items/7');

    await user.click(screen.getByRole('link', { name: 'Back to the list' }));
    expect(question()).toBeInTheDocument();
  });

  it('has the browser ask before it closes or reloads the page, until the page is left', () => {
    const { unmount } = renderPage(true);

    expect(asksOnUnload()).toBe(true);
    unmount();
    expect(asksOnUnload()).toBe(false);
  });

  it('asks in the language of the admin', async () => {
    await act(async () => {
      await testI18n.changeLanguage('vi');
    });
    const { user } = renderPage(true);

    await user.click(screen.getByRole('link', { name: 'Back to the list' }));

    const dialog = screen.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
    expect(dialog).toHaveAccessibleDescription('Những gì bạn vừa sửa ở trang này sẽ mất.');
    expect(screen.getByRole('button', { name: 'Ở lại' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bỏ thay đổi' })).toBeInTheDocument();
  });
});
