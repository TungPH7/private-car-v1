import { useEffect } from 'react';

import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import { type InfoPageCode, useInfoPage } from '../api/info-pages';

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** The load of the form of an information page (ADM-INFO02): the page it opens on, and what a failed load does. */
export function useInfoPageLoad(page: InfoPageCode) {
  const query = useInfoPage(page);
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
