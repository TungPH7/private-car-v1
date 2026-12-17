import { useEffect } from 'react';

import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { paths } from '@/config/paths';
import { useAdminPlace } from '@/features/places/api/places';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useLocale } from '@/lib/i18n/use-locale';
import { useSaveStatus } from '@/stores/ui/use-save-status';

// The logic of the page of a place (ADM-ROUT04 at /places/new and /places/:placeId): which place, its title, and what a
// failed load does. place-edit-route.tsx lays it out, the form itself is place-form.tsx.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;

export function usePlaceEditor() {
  const { t } = useTranslation('places');
  const { locale } = useLocale();
  const { placeId = paths.place.newId } = useParams();
  const isNew = placeId === paths.place.newId;
  const query = useAdminPlace(isNew ? null : placeId);
  const { clear } = useSaveStatus();
  const loadStatus = isApiError(query.error) ? query.error.status : undefined;

  // The save status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  // Signed out, or the session ended, while the place loads: sign in again, then the admin comes back to this page.
  useEffect(() => {
    if (loadStatus === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
  }, [loadStatus]);

  const place = isNew ? null : (query.data ?? null);
  let title = t('form.editFallback');
  if (isNew) title = t('form.addTitle');
  else if (place) title = t('form.editTitle', { name: place.translations[locale].name });

  return {
    /** Remounts the form on another place, so it starts from that place. */
    formKey: placeId,
    title,
    isNew,
    place,
    isLoading: !isNew && query.isPending,
    notFound: loadStatus === HTTP_NOT_FOUND,
    loadFailed:
      query.isError &&
      loadStatus !== HTTP_UNAUTHORIZED &&
      loadStatus !== HTTP_FORBIDDEN &&
      loadStatus !== HTTP_NOT_FOUND,
    forbidden: loadStatus === HTTP_FORBIDDEN,
    reload: () => void query.refetch(),
  };
}
