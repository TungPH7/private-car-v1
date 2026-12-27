import { Trans, useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { NotFoundRoute } from '@/app/routes/not-found/not-found-route';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { useWebUrl } from '@/config/use-runtime-config';
import { type InfoPageCode, isInfoPageCode } from '@/features/info-pages/api/info-pages';
import { InfoPageEditor } from '@/features/info-pages/components/info-page-editor';

import styles from './info-page-edit-route.module.css';

/** The language "Xem trên web" opens: the one every page has. */
const WEB_LOCALE = 'en';

// The page of an information page (ADM-INFO02) at /pages/:pageId, whose id is the path of the page on the web: the way
// back to the list, the title and "Xem trên web" (.1), then the form (.2–.9). Any other id has no page. Behind
// RequireModule('info-page') in src/app/routes.tsx.
export function InfoPageEditRoute() {
  const { pageId } = useParams();
  if (!isInfoPageCode(pageId)) return <NotFoundRoute />;
  // A key of its own, so the form of one page never takes what was typed in another.
  return <EditPage key={pageId} page={pageId} />;
}

function EditPage({ page }: { page: InfoPageCode }) {
  const { t } = useTranslation('info-pages');
  const webUrl = useWebUrl();
  const name = t(`pages.${page}.name`);
  const path = `/${page}`;

  return (
    <>
      <Link className="back-link" to={paths.infoPages.getHref()}>
        <Icon name="arrowLeft" className="back-link__icon" />
        {t('form.back')}
      </Link>
      <PageHeader
        title={name}
        description={
          <Trans
            t={t}
            i18nKey="form.shownAt"
            values={{ path }}
            components={{ path: <span className={styles['path']} /> }}
          />
        }
        action={
          webUrl === null ? null : (
            <a
              className="btn"
              href={new URL(`/${WEB_LOCALE}${path}`, webUrl).href}
              target="_blank"
              rel="noreferrer"
              aria-label={t('form.viewOnWebName', { name })}
            >
              <Icon name="externalLink" className="btn__icon" />
              {t('form.viewOnWeb')}
            </a>
          )
        }
      />
      <InfoPageEditor page={page} />
    </>
  );
}
