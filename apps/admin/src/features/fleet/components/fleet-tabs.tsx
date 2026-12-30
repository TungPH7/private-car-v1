import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { paths } from '@/config/paths';

import { useDrivers } from '../api/drivers';
import { useVehicleTypes } from '../api/vehicle-types';

// ADM-FLT01.2, ADM-FLT03.2: the tabs of the Fleet page, links in a .page-tabs, as each has its own URL; the one in view
// carries aria-current="page". Each shows how many it has, once that is known: a list that does not load says so on its
// own tab.
export function FleetTabs() {
  const { t } = useTranslation('fleet');
  const carCount = useVehicleTypes().data?.vehicleTypes.length;
  const driverCount = useDrivers().data?.drivers.length;

  const tabs = [
    {
      to: paths.fleet.getHref(),
      name: t('tabs.cars'),
      count: carCount,
      countText: carCount === undefined ? '' : t('tabs.carsCount', { count: carCount }),
    },
    {
      to: paths.fleetDrivers.getHref(),
      name: t('tabs.drivers'),
      count: driverCount,
      countText: driverCount === undefined ? '' : t('tabs.driversCount', { count: driverCount }),
    },
  ];

  return (
    <nav className="page-tabs" aria-label={t('tabs.label')}>
      {tabs.map(({ to, name, count, countText }) => (
        <NavLink
          key={to}
          className="page-tabs__tab"
          to={to}
          end
          aria-label={count === undefined ? undefined : `${name}, ${countText}`}
        >
          {name}
          {count === undefined ? null : <span className="page-tabs__count">{count}</span>}
        </NavLink>
      ))}
    </nav>
  );
}
