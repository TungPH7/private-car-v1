import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { RouteList } from '@/features/routes/components/route-list';

// The Routes page (ADM-ROUT01): its title and description (.3) with "Thêm tuyến" (.4), then the list of the routes with
// their order (.5–.13). Behind RequireModule('route') in src/app/routes.tsx: an account without route:manage gets the No
// access page.
export function RouteListRoute() {
  const { t } = useTranslation('routes');

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description')}
        action={
          <Link className="btn btn--primary" to={paths.route.getHref(paths.route.newId)}>
            <Icon name="plus" className="btn__icon" />
            {t('add')}
          </Link>
        }
      />
      <RouteList />
    </>
  );
}
