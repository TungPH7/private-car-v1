import { useLocale, useTranslations } from 'next-intl';

import { ErrorView } from '~/features/site/components/error-view';

/**
 * The 404 page of the web, USR-ERR01 of PCAR-8, in the language of the URL (AC5). The proxy renders an unsupported
 * prefix such as /de as /en, so its page is in English and "Back to home" goes to /en (AC15). A plain link, as the
 * wordmark: the home page loads in full.
 */
export function NotFoundView() {
  const t = useTranslations('NotFound');
  const locale = useLocale();

  return (
    <ErrorView
      label={t('label')}
      heading={t('heading')}
      description={t('description')}
      action={
        <a className="ld-btn ld-btn--primary" href={`/${locale}`}>
          {t('backHome')}
        </a>
      }
    />
  );
}
