'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { useBrandName } from '~/features/site/components/brand-name';
import { ErrorView } from '~/features/site/components/error-view';
import { captureError } from '~/lib/monitoring/capture-error';
import { formatPageTitle } from '~/lib/seo/page-title';

/**
 * The page of a render error under `[locale]`, in the layout of USR-ERR01 of PCAR-8 with no label: "Something went
 * wrong", "Please try again in a moment." and "Try again", in the language of the URL, between the header and the
 * footer of the layout. A render error before the first byte answers HTTP 500 (ADR-0002).
 *
 * SEO section of the SPEC: no canonical or hreflang, and noindex. Next writes noindex and the title of the layout into
 * the `<head>` of a 500 response; the title and the noindex here, which React puts in `<head>`, hold once the page has
 * rendered in the browser, where the head of the failed page would replace them.
 *
 * It does not catch an error of `[locale]/layout.tsx` itself: that one reaches `app/global-error.tsx`. In production
 * the error of a server component arrives with its digest only, which `captureError` reports so that it matches the
 * full record `onRequestError` wrote on the server (instrumentation.ts).
 */
export default function LocaleError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations('Error');
  const brandName = useBrandName();

  useEffect(() => {
    const digest = error instanceof Error && 'digest' in error ? error.digest : undefined;
    captureError(error, { source: 'react-error-boundary', digest });
  }, [error]);

  return (
    <>
      <title>{formatPageTitle(t('title'), brandName)}</title>
      <meta name="robots" content="noindex" />
      <ErrorView
        heading={t('heading')}
        description={t('description')}
        action={
          // retry() fetches the segment again and renders it: right for a passing failure of the data.
          <button type="button" className="ld-btn ld-btn--primary" onClick={() => retry()}>
            {t('retry')}
          </button>
        }
      />
    </>
  );
}
