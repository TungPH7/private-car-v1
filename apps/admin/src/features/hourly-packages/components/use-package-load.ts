import { useEffect } from 'react';

import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import { useHourlyPackages } from '../api/hourly-packages';

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** The load of the Hourly car hire page (ADM-TRIP03.5): the packages its form opens on, and what a failed load does. */
export function usePackageLoad() {
  const query = useHourlyPackages();
  const { clear } = useSaveStatus();
  const status = isApiError(query.error) ? query.error.status : undefined;

  // The save status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  // Signed out, or the session ended, while the packages load: sign in again, then the admin comes back to this page.
  useEffect(() => {
    if (status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
  }, [status]);

  return {
    /** Undefined until the first load; a reload that fails keeps them. */
    saved: query.data,
    isLoading: query.isPending,
    loadFailed: query.isLoadingError && status !== HTTP_UNAUTHORIZED,
    forbidden: status === HTTP_FORBIDDEN,
    retry: () => void query.refetch(),
  };
}
