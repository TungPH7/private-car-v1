import { useEffect } from 'react';

import { type UseQueryResult } from '@tanstack/react-query';

import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import { useDriver, useDrivers } from '../api/drivers';

// The loads of the pages of the drivers (ADM-FLT03.3, ADM-FLT04.1), and what a failed one does. The components only lay
// them out.

const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;

function useLoadState<T>(query: UseQueryResult<T>) {
  const status = isApiError(query.error) ? query.error.status : undefined;

  // Signed out, or the session ended, while the page loads: sign in again, then the admin comes back here.
  useEffect(() => {
    if (status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
  }, [status]);

  return {
    status,
    loadFailed: query.isLoadingError && status !== HTTP_UNAUTHORIZED,
    forbidden: status === HTTP_FORBIDDEN,
    retry: () => void query.refetch(),
  };
}

export function useDriverList() {
  const query = useDrivers();
  return {
    ...useLoadState(query),
    /** Undefined until the first load; a reload that fails keeps them. */
    drivers: query.data?.drivers,
    isLoading: query.isPending,
  };
}

/** The driver the form opens on, or none to wait for while `driverId` is null, the form of a new driver. */
export function useDriverLoad(driverId: string | null) {
  const query = useDriver(driverId);
  const { clear } = useSaveStatus();
  const { status, ...load } = useLoadState(query);

  // The save status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  return {
    ...load,
    driver: query.data,
    isLoading: driverId !== null && query.isPending,
    /** No driver has this id, or it is no id at all, which the api answers with a 400. */
    notFound: status === HTTP_NOT_FOUND || status === HTTP_BAD_REQUEST,
  };
}
