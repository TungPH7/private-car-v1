import { useEffect, useState } from 'react';

import { useNavigate, useParams } from 'react-router';

import { NotFoundRoute } from '@/app/routes/not-found/not-found-route';
import { paths } from '@/config/paths';
import { DriverEditor } from '@/features/fleet/components/driver-editor';

// The page of a driver (ADM-FLT04), of a new one at /fleet/drivers/new or of a saved one at /fleet/drivers/:driverId. A
// new driver moves to its own address once saved, and the same form goes on there: what was typed while the save ran
// stays, and so does the focus. Behind RequireModule('fleet') in src/app/routes.tsx.
export function DriverEditRoute() {
  const { driverId = '' } = useParams();
  const navigate = useNavigate();
  /** The driver this form added, whose address is still the page of a new one to the form. */
  const [createdId, setCreatedId] = useState<string | null>(null);

  // After the render that saved the driver, so the guard of the form knows the address of the driver by then.
  useEffect(() => {
    if (createdId !== null) void navigate(paths.fleetDriver.getHref(createdId), { replace: true });
  }, [createdId, navigate]);

  const isNew = driverId === paths.fleetDriver.newId || driverId === createdId;
  return (
    <DriverEditor
      // A key of its own, so the form of one driver never takes what was typed in another.
      key={isNew ? paths.fleetDriver.newId : driverId}
      driverId={isNew ? null : driverId}
      onCreated={setCreatedId}
      notFound={<NotFoundRoute />}
    />
  );
}
