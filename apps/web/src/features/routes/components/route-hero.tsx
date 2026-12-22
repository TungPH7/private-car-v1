import { useTranslations } from 'next-intl';

import { ClockIcon, PlaneIcon, RulerIcon } from '~/components/icon';
import { DetailHero } from '~/features/routes/components/detail-hero';
import { useRouteHero } from '~/features/routes/components/use-route-hero';
import { type RouteDetail } from '~/lib/routes/route-schema';

/** The key of the chip of the airport pickup, which has the plane icon of the badge of the route cards. */
const AIRPORT_CHIP = 'airport-pickup';

export interface RouteHeroProps {
  readonly route: RouteDetail;
  /** The exchange rate of the admin, or `null` when it has none: the "from" price is in VND only (AC25). */
  readonly vndPerUsd: number | null;
}

/**
 * The top of a route page (USR-ROUT02.2–.7; AC16): the cover of the route, the link back to the list, the name of the
 * route as the one H1, the "from" price, the time and the distance, and the chips.
 */
export function RouteHero({ route, vndPerUsd }: RouteHeroProps) {
  const t = useTranslations('RoutePage');
  const text = useRouteHero(route, vndPerUsd);

  return (
    <DetailHero
      cover={route.coverImage}
      coverAlt={text.coverAlt}
      backHref="/routes"
      backLabel={t('allRoutes')}
      title={route.name}
      fromLabel={text.fromLabel}
      fromPrice={text.fromPrice}
      facts={[
        { key: 'duration', icon: <ClockIcon />, label: text.duration },
        { key: 'distance', icon: <RulerIcon />, label: text.distance },
      ]}
      chips={text.chips.map((chip) =>
        chip.key === AIRPORT_CHIP ? { ...chip, icon: <PlaneIcon /> } : chip,
      )}
    />
  );
}
