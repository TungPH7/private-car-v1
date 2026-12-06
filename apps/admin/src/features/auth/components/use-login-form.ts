import { zodResolver } from '@hookform/resolvers/zod';
import { type ParseKeys } from 'i18next';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { z } from 'zod';

import { paths } from '@/config/paths';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { isApiError } from '@/lib/api/api-error';

// The logic of the sign-in form (ADM-AUTH01): the checks of its two fields, the message of a failed sign-in, and the
// way to the start page once signed in. login-form.tsx only lays it out.

/** The messages of the fields, as keys of the translations: the form translates them when it renders. */
const FIELD_ERROR = {
  emailRequired: 'auth.login.errors.emailRequired',
  emailInvalid: 'auth.login.errors.emailInvalid',
  passwordRequired: 'auth.login.errors.passwordRequired',
} as const satisfies Record<string, ParseKeys>;

type FieldErrorKey = (typeof FIELD_ERROR)[keyof typeof FIELD_ERROR];

const FIELD_ERROR_KEYS: readonly string[] = Object.values(FIELD_ERROR);

function isFieldErrorKey(value: string | undefined): value is FieldErrorKey {
  return value !== undefined && FIELD_ERROR_KEYS.includes(value);
}

/** The message of a failed sign-in (ADM-AUTH01.5), as a key of the translations. */
export const LOGIN_ERROR = {
  invalidCredentials: 'auth.login.errors.invalidCredentials',
  tooManyAttempts: 'auth.login.errors.tooManyAttempts',
  serverUnreachable: 'auth.login.errors.serverUnreachable',
} as const satisfies Record<string, ParseKeys>;

export type LoginErrorKey = (typeof LOGIN_ERROR)[keyof typeof LOGIN_ERROR];

const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR = 500;
const HTTP_CLIENT_ERROR = 400;

/**
 * Which message a failed sign-in shows: too many attempts for a 429 (NFR14), the server out of reach when no answer
 * came or the server failed, and a wrong email or password for any other refusal of the api.
 */
export function loginErrorKey(error: unknown): LoginErrorKey {
  if (!isApiError(error) || error.status === undefined) return LOGIN_ERROR.serverUnreachable;
  if (error.status === HTTP_TOO_MANY_REQUESTS) return LOGIN_ERROR.tooManyAttempts;
  if (error.status >= HTTP_SERVER_ERROR) return LOGIN_ERROR.serverUnreachable;
  if (error.status >= HTTP_CLIENT_ERROR) return LOGIN_ERROR.invalidCredentials;
  return LOGIN_ERROR.serverUnreachable;
}

// An empty email and a malformed one get their own message: the format is checked only once there is an email.
const loginFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: FIELD_ERROR.emailRequired })
    .pipe(z.email({ error: FIELD_ERROR.emailInvalid })),
  password: z.string().min(1, { error: FIELD_ERROR.passwordRequired }),
});

type LoginFormValues = z.input<typeof loginFormSchema>;

export function useLoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' } satisfies LoginFormValues,
  });

  // react-hook-form focuses the first field in error itself (shouldFocusError), as ADM-AUTH01.6 asks.
  const submit = handleSubmit((values) => {
    login.mutate(values, {
      onSuccess: () => void navigate(paths.home.getHref(), { replace: true }),
    });
  });

  return {
    register,
    submit,
    emailError: isFieldErrorKey(errors.email?.message) ? errors.email.message : undefined,
    passwordError: isFieldErrorKey(errors.password?.message) ? errors.password.message : undefined,
    isSubmitting: login.isPending,
    errorKey: login.isError ? loginErrorKey(login.error) : null,
  };
}
