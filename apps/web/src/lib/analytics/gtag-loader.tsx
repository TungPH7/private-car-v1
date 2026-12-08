'use client';

import { useEffect } from 'react';

import { googleTag, googleTagIdsOf, type GoogleTagIds } from './gtag';

/**
 * The loader of GA4 and Google Ads (AC36–AC38, NFR21 of PCAR-8). The layout renders it only when the server has a GA4 or
 * Google Ads ID, already checked there, so a page with neither loads no script of Google and sends no event (AC37). It
 * starts the Google tag of the page, which waits for the `load` event, then for the first click or tap of the visitor, or
 * 5 seconds and no scroll, sets Consent Mode, then loads gtag.js (`gtag.ts`). A client island that renders nothing.
 */
export function GtagLoader({ ga4MeasurementId, googleAdsId }: GoogleTagIds): null {
  useEffect(
    () => googleTag.start(googleTagIdsOf({ ga4MeasurementId, googleAdsId })),
    [ga4MeasurementId, googleAdsId],
  );
  return null;
}
