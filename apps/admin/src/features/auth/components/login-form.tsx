import { useTranslation } from 'react-i18next';

import { TextField } from '@/components/form/text-field';
import { Icon } from '@/components/icon/icon';

import { useLoginForm } from './use-login-form';

// The form of the sign-in page (ADM-AUTH01.3–.6): email, password, the message of a failed sign-in, and the button.
// The logic is in use-login-form.ts; this file lays it out with the classes of the design system.
export function LoginForm() {
  const { t } = useTranslation();
  const { register, submit, emailError, passwordError, isSubmitting, errorKey } = useLoginForm();

  return (
    <form className="login-form" onSubmit={(event) => void submit(event)} noValidate>
      <TextField
        label={t('auth.login.email')}
        type="email"
        autoComplete="email"
        error={emailError ? t(emailError) : undefined}
        {...register('email')}
      />
      <TextField
        label={t('auth.login.password')}
        type="password"
        autoComplete="current-password"
        error={passwordError ? t(passwordError) : undefined}
        {...register('password')}
      />
      {/* Takes no room until a sign-in fails. */}
      {errorKey ? (
        <p role="alert" className="alert">
          <Icon name="alertCircle" className="alert__icon" />
          {t(errorKey)}
        </p>
      ) : null}
      <button type="submit" className="btn btn--primary btn--block" disabled={isSubmitting}>
        {isSubmitting ? t('auth.login.submitting') : t('auth.login.submit')}
      </button>
    </form>
  );
}
