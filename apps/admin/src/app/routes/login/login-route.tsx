import { useTranslation } from 'react-i18next';

import { LanguageSwitcher } from '@/components/i18n/language-switcher';
import { LoginForm } from '@/features/auth/components/login-form';
import { useBrandName } from '@/features/site-settings/api/get-site-settings';

// ADM-AUTH01, Sign in: a page of its own without the frame, over the wall and orbs of the backdrop. In the middle a
// glass .card: the wordmark and its line (.1, not a link), the H1 (.2), the form (.3–.6), then the language (.7).
export function LoginRoute() {
  const { t } = useTranslation();
  const brandName = useBrandName();

  return (
    <main className="auth">
      <div className="card auth__card">
        <div className="auth__brand">
          <span className="auth__brand-name">{brandName}</span>
          <span className="auth__brand-tagline">{t('shell.brandTagline')}</span>
        </div>
        <h1 className="auth__title">{t('auth.login.title')}</h1>
        <LoginForm />
        <div className="auth__lang">
          <LanguageSwitcher />
        </div>
      </div>
    </main>
  );
}
