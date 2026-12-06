import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/shell/page-header';

interface ErrorFallbackProps {
  /** Renders the failed part again. */
  onRetry: () => void;
  /**
   * True when the frame of the admin failed too (the app-level boundary, or the root route): the page then stands
   * alone in a <main> of its own. Otherwise it sits in the content of the frame, which has the <main>.
   */
  standalone?: boolean;
}

// The page of a render that failed (the ErrorBoundary of the admin): the layout of ADM-ERR01, with the H1
// "Something went wrong", "Try again in a few seconds." and a "Try again" button in place of its link. It shows no
// detail of the error, which goes to monitoring instead (captureError of the boundary).
export function ErrorFallback({ onRetry, standalone = false }: ErrorFallbackProps) {
  const { t } = useTranslation();

  const content = (
    <section role="alert">
      <PageHeader title={t('errors.crash.title')} description={t('errors.crash.description')} />
      <button type="button" className="btn btn--primary" onClick={onRetry}>
        {t('errors.crash.action')}
      </button>
    </section>
  );

  return standalone ? <main className="page-alone">{content}</main> : content;
}
