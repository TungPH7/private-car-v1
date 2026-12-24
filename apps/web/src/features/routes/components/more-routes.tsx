import { useTranslations } from 'next-intl';

import { CARD_ROW_SIZES, CardRow } from '~/features/routes/components/card-row';
import { RouteFareCard } from '~/features/routes/components/route-fare-card';
import { RouteSection } from '~/features/routes/components/route-section';
import { type PlaceRef, type RouteSummary } from '~/lib/routes/route-schema';

export interface MoreRoutesProps {
  /** Where the route of the page starts, and each of the other routes with it. */
  readonly origin: PlaceRef;
  /** The other routes from that place, at most 3, in the order of the admin. */
  readonly routes: readonly RouteSummary[];
  /** The exchange rate of the admin, or `null` when it has none: the cards show VND only. */
  readonly vndPerUsd: number | null;
}

/**
 * The other routes from the same origin at the end of a route page (USR-ROUT02.18 of PCAR-140; AC20): the section
 * `more`, named by its H2, "More routes from {from}", with a white card per route. Nothing with no other route. A server
 * component.
 */
export function MoreRoutes({ origin, routes, vndPerUsd }: MoreRoutesProps) {
  const t = useTranslations('RouteEnd');

  if (routes.length === 0) return null;

  const title = t('moreRoutesTitle', { from: origin.name });

  return (
    <RouteSection id="more" title={title}>
      <CardRow
        label={title}
        items={routes}
        renderCard={(route) => (
          <RouteFareCard route={route} vndPerUsd={vndPerUsd} sizes={CARD_ROW_SIZES} />
        )}
      />
    </RouteSection>
  );
}
