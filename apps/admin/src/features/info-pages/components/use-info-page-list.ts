import { useEffect } from 'react';

import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';

import { useInfoPages } from '../api/info-pages';

// The load of the list of the information pages (ADM-INFO01.3), and what a failed one does. info-page-list.tsx only
// lays it out.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

export function useInfoPageList() {
  const query = useInfoPages();
  const status = isApiError(query.error) ? query.error.status : undefined;

  // Signed out, or the session ended, while the list loads: sign in again, then the admin comes back to this page.
  useEffect(() => {
    if (status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
  }, [status]);

  return {
    /** Undefined until the first load; a reload that fails keeps them. */
    pages: query.data?.pages,
    faqCount: query.data?.faqItemCount,
    isLoading: query.isPending,
    loadFailed: query.isLoadingError && status !== HTTP_UNAUTHORIZED,
    forbidden: status === HTTP_FORBIDDEN,
    retry: () => void query.refetch(),
  };
}
