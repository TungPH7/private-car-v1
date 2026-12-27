import { PolicyPage } from '~/features/info-pages/components/policy-page';
import { type PolicyCode } from '~/lib/info-pages/info-page-schema';

import { InfoPageRoute, type InfoPageRouteProps } from '../info-page-route';

/**
 * What the routes of the three policies share: `/{locale}/cancellation-policy`, `/{locale}/privacy-policy` and
 * `/{locale}/terms` (USR-INFO05 of Epic PCAR-152). Each `page.tsx` only names its policy.
 */
export function PolicyRoute({ page, params }: InfoPageRouteProps & { page: PolicyCode }) {
  return (
    <InfoPageRoute page={page} params={params}>
      {({ content, brandName }) => (
        <PolicyPage page={page} content={content} brandName={brandName} />
      )}
    </InfoPageRoute>
  );
}
