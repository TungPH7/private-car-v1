import { useEffect, useMemo } from 'react';

import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { paths } from '@/config/paths';
import { useAdminPlaces } from '@/features/places/api/places';
import { byLocale } from '@/features/routes/model/route-form-schema';
import { placeOptionsOf } from '@/features/routes/components/use-route-editor';
import { useAdminTour } from '@/features/tours/api/tours';
import { tourNameOf } from '@/features/tours/model/tour-name';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useLocale } from '@/lib/i18n/use-locale';
import { useSaveStatus } from '@/stores/ui/use-save-status';

// The logic of the page of a tour (ADM-TRIP02 at /day-trips/new and /day-trips/:tourId): which tour, the places its form
// chooses from, its title, and what a failed load does. tour-edit-route.tsx lays it out, the form itself is
// tour-form.tsx.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;

function statusOf(error: unknown): number | undefined {
  return isApiError(error) ? error.status : undefined;
}

export function useTourEditor() {
  const { t } = useTranslation('tours');
  const { locale } = useLocale();
  const { tourId = paths.dayTrip.newId } = useParams();
  const isNew = tourId === paths.dayTrip.newId;
  const tourQuery = useAdminTour(isNew ? null : tourId);
  const placesQuery = useAdminPlaces();
  const { clear } = useSaveStatus();
  const tourStatus = statusOf(tourQuery.error);
  const placesStatus = statusOf(placesQuery.error);
  const statuses = [tourStatus, placesStatus];

  // The save status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  // Signed out, or the session ended, while the page loads: sign in again, then the admin comes back to this page.
  const signedOut = statuses.includes(HTTP_UNAUTHORIZED);
  useEffect(() => {
    if (signedOut) getApiAuth().onUnauthorized();
  }, [signedOut]);

  const places = useMemo(
    () => placeOptionsOf(placesQuery.data ?? [], locale),
    [placesQuery.data, locale],
  );
  const tour = isNew ? null : (tourQuery.data ?? null);

  let title = t('form.editFallback');
  if (isNew) title = t('form.addTitle');
  else if (tour) {
    // "Sửa tour: Huế City Tour – 3 Điểm", the name as the list shows it (ADM-TRIP02.4, ADM-TRIP01.8).
    const name = tourNameOf(
      byLocale((code) => tour.translations[code].name),
      locale,
    );
    title = t('form.editTitle', { name: name?.text ?? t('tour.unnamed') });
  }

  // A 401 goes to sign in, a 403 to the No access page, and a 404 of the tour has its own message.
  const isRefused = (status: number | undefined) =>
    status === HTTP_UNAUTHORIZED || status === HTTP_FORBIDDEN;
  const loadFailed = tourQuery.isError && !isRefused(tourStatus) && tourStatus !== HTTP_NOT_FOUND;
  const placesFailed = placesQuery.isError && !isRefused(placesStatus);

  return {
    /** Remounts the form on another tour, so it starts from that tour. */
    formKey: tourId,
    title,
    tour,
    places,
    /** The form shows once the tour, if any, and the places are there. */
    isReady: placesQuery.isSuccess && (isNew || tour !== null),
    isLoading: (!isNew && tourQuery.isPending) || placesQuery.isPending,
    notFound: tourStatus === HTTP_NOT_FOUND,
    loadFailed,
    placesFailed: !loadFailed && placesFailed,
    forbidden: statuses.includes(HTTP_FORBIDDEN),
    reload: () => {
      if (tourQuery.isError) void tourQuery.refetch();
      if (placesQuery.isError) void placesQuery.refetch();
    },
  };
}
