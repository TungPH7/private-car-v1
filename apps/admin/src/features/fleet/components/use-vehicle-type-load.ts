import { useEffect } from 'react';

import { type VehicleType } from '@/features/routes/api/routes';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import { useVehicleType } from '../api/vehicle-types';

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** The load of the form of a vehicle type (ADM-FLT02): the vehicle type it opens on, and what a failed load does. */
export function useVehicleTypeLoad(code: VehicleType) {
  const query = useVehicleType(code);
  const { clear } = useSaveStatus();
  const status = isApiError(query.error) ? query.error.status : undefined;

  // The save status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  // Signed out, or the session ended, while the page loads: sign in again, then the admin comes back here.
  useEffect(() => {
    if (status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
  }, [status]);

  return {
    saved: query.data,
    isLoading: query.isPending,
    loadFailed: query.isLoadingError && status !== HTTP_UNAUTHORIZED,
    forbidden: status === HTTP_FORBIDDEN,
    retry: () => void query.refetch(),
  };
}
