import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { useAuth } from '@/features/auth/hooks/use-auth';

// ADM-ERR02, No access: the account signed in lacks the permission of the page it opened (RequireModule sends it
// here). In the frame of the admin like ADM-ERR01; its button (.6) signs out, then opens the sign-in page.
export function AccessDeniedRoute() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { logout } = useAuth();

  const signInAsAnother = () => {
    // Sign-out clears the local session even when the api cannot be reached, so the sign-in page opens either way.
    logout.mutate(undefined, {
      onSettled: () => void navigate(paths.login.getHref(), { replace: true }),
    });
  };

  return (
    <>
      <PageHeader
        title={t('errors.accessDenied.title')}
        description={t('errors.accessDenied.description')}
      />
      <button
        type="button"
        className="btn btn--primary"
        disabled={logout.isPending}
        onClick={signInAsAnother}
      >
        {t('errors.accessDenied.action')}
      </button>
    </>
  );
}
