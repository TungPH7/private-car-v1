import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { paths } from '@/config/paths';

interface FleetTabsProps {
  /** The number of vehicle types, once it is known. */
  carCount: number | undefined;
}

// ADM-FLT01.2: the tabs of the Fleet page, links in a .page-tabs, as each has its own URL; the one in view carries
// aria-current="page". "Tài xế" (ADM-FLT03) joins with its page, in PCAR-183.
export function FleetTabs({ carCount }: FleetTabsProps) {
  const { t } = useTranslation('fleet');
  return (
    <nav className="page-tabs" aria-label={t('tabs.label')}>
      <NavLink
        className="page-tabs__tab"
        to={paths.fleet.getHref()}
        end
        aria-label={
          carCount === undefined
            ? undefined
            : `${t('tabs.cars')}, ${t('tabs.carsCount', { count: carCount })}`
        }
      >
        {t('tabs.cars')}
        {carCount === undefined ? null : <span className="page-tabs__count">{carCount}</span>}
      </NavLink>
    </nav>
  );
}
