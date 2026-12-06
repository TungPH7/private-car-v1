'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import { zalandoSans } from '~/config/fonts';
import { localeOfPathname, localeSettings } from '~/config/i18n';
import { siteDefaults } from '~/config/site-defaults';
import { ErrorView } from '~/features/site/components/error-view';
import { useErrorMessages } from '~/i18n/use-error-messages';
import { captureError } from '~/lib/monitoring/capture-error';
import { formatPageTitle } from '~/lib/seo/page-title';

import '~/styles/tokens.css';
import '~/styles/base.css';
import '~/styles/components.css';

/**
 * The page of a render error of the `[locale]` layout itself, which `[locale]/error.tsx` cannot catch: the last net of
 * the web. It replaces the layout, so it writes its own `<html>` and `<body>` and has no header, footer, brand of the
 * configuration or provider of next-intl. It keeps the rest of the page of a render error (USR-ERR01 of PCAR-8): the
 * copy in the language of the URL, `en` for an unsupported prefix, which loads with the error (`useErrorMessages`);
 * "Try again"; noindex, no canonical or hreflang (SEO section of the SPEC). Next answers it with HTTP 500.
 *
 * A client component: no `metadata` export, so the title and noindex are React elements, which React puts in `<head>`.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const locale = localeOfPathname(usePathname());
  const messages = useErrorMessages(locale);

  useEffect(() => {
    const digest = error instanceof Error && 'digest' in error ? error.digest : undefined;
    captureError(error, { source: 'global-error', digest });
  }, [error]);

  return (
    <html lang={localeSettings[locale].languageTag} className={zalandoSans.variable}>
      <body>
        <meta name="robots" content="noindex" />
        {messages ? (
          <>
            <title>{formatPageTitle(messages.title, siteDefaults.brandName)}</title>
            <ErrorView
              heading={messages.heading}
              description={messages.description}
              action={
                <button type="button" className="ld-btn ld-btn--primary" onClick={() => retry()}>
                  {messages.retry}
                </button>
              }
            />
          </>
        ) : null}
      </body>
    </html>
  );
}
