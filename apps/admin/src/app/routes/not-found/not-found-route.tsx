import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';

// ADM-ERR01, Not found: every path of the admin that has no page (route '*'), the old paths of the sample pages of
// the template included (AC10). In the frame of the admin, for a signed-in account only; its title (.4), description
// (.5) and the way back to the start page (.6).
export function NotFoundRoute() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader
        title={t('errors.notFound.title')}
        description={t('errors.notFound.description')}
      />
      <Link className="btn btn--primary" to={paths.home.getHref()}>
        {t('errors.notFound.action')}
      </Link>
    </>
  );
}
