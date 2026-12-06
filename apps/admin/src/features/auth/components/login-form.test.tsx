import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';

import { LoginForm } from '@/features/auth/components/login-form';
import { clearTokens, getAccessToken } from '@/lib/auth/token-storage';
import { server } from '@/testing/msw/server';
import { renderWithRouter, screen, waitFor } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

// The form of the sign-in page (ADM-AUTH01.3–.6): its checks, the messages of a failed sign-in, and the way to the
// start page of the admin once signed in.

function renderLoginForm() {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginForm /> },
      { path: '/', element: <p>start page</p> },
    ],
    { initialEntries: ['/login'] },
  );
  return { router, ...renderWithRouter(router) };
}

function answerTokensWith(status: number) {
  server.use(
    http.post('*/v1/auth/tokens', () => HttpResponse.json({ status, title: 'error' }, { status })),
  );
}

describe('LoginForm', () => {
  afterEach(() => {
    clearTokens();
  });

  it('asks for both fields when they are empty, and focuses the email first (ADM-AUTH01.3, .4, .6)', async () => {
    const { user } = renderLoginForm();

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    const email = screen.getByLabelText('Email');
    const password = screen.getByLabelText('Password');
    expect(await screen.findByText('Enter your email.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(email).toHaveFocus();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Enter your email.');
    expect(password).toHaveAccessibleDescription('Enter your password.');
    expect(getAccessToken()).toBeNull();
  });

  it('tells a badly formed email apart from an empty one', async () => {
    const { user } = renderLoginForm();

    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('This email is not in a valid format.')).toBeInTheDocument();
    expect(screen.queryByText('Enter your email.')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(getAccessToken()).toBeNull();
  });

  it('focuses the password when only the password is missing', async () => {
    const { user } = renderLoginForm();

    await user.type(screen.getByLabelText('Email'), 'owner@example.com');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter your password.')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveFocus();
  });

  it('checks the fields in Vietnamese', async () => {
    await testI18n.changeLanguage('vi');
    const { user } = renderLoginForm();

    await user.type(screen.getByLabelText('Email'), 'sai-dinh-dang');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByText('Email chưa đúng định dạng.')).toBeInTheDocument();
    expect(screen.getByText('Nhập mật khẩu.')).toBeInTheDocument();
  });

  it('stores the tokens and goes to the start page of the admin once signed in', async () => {
    const { user, router } = renderLoginForm();

    await user.type(screen.getByLabelText('Email'), 'owner@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('start page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(getAccessToken()).toBe('test-access');
  });

  it('locks the button and says it is signing in while the request runs', async () => {
    server.use(
      http.post('*/v1/auth/tokens', async () => {
        await delay('infinite');
        return HttpResponse.json({});
      }),
    );
    const { user } = renderLoginForm();

    await user.type(screen.getByLabelText('Email'), 'owner@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    const button = await screen.findByRole('button', { name: 'Signing in…' });
    expect(button).toBeDisabled();
  });

  it('shows no message before a sign-in fails', () => {
    renderLoginForm();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    [401, 'The email or password is not correct.'],
    [400, 'The email or password is not correct.'],
    [429, 'Too many failed sign-ins. Try again in a few minutes.'],
    [500, 'Could not reach the server. Try again later.'],
    [503, 'Could not reach the server. Try again later.'],
  ])('answers a status %i of the api with "%s" (ADM-AUTH01.5)', async (status, message) => {
    answerTokensWith(status);
    const { user } = renderLoginForm();

    await user.type(screen.getByLabelText('Email'), 'owner@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(getAccessToken()).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('says the server cannot be reached when the request gets no answer', async () => {
    server.use(http.post('*/v1/auth/tokens', () => HttpResponse.error()));
    const { user } = renderLoginForm();

    await user.type(screen.getByLabelText('Email'), 'owner@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not reach the server. Try again later.',
    );
  });

  it('says the email or password is wrong in Vietnamese', async () => {
    await testI18n.changeLanguage('vi');
    answerTokensWith(401);
    const { user } = renderLoginForm();

    await user.type(screen.getByLabelText('Email'), 'owner@example.com');
    await user.type(screen.getByLabelText('Mật khẩu'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.');
    });
  });
});
