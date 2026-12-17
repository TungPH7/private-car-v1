import { useEffect, useMemo } from 'react';

import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { paths } from '@/config/paths';
import { type AdminPlaceListItem, useAdminPlaces } from '@/features/places/api/places';
import { useAdminRoute } from '@/features/routes/api/routes';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { type Locale } from '@/lib/i18n/config';
import { useLocale } from '@/lib/i18n/use-locale';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import { type PlaceOption } from './route-field-parts';

// The logic of the page of a route (ADM-ROUT02 at /routes/new and /routes/:routeId): which route, the places its form
// chooses from, its title, and what a failed load does. route-edit-route.tsx lays it out, the form itself is
// route-form.tsx.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;

/** The places, A to Z by their name in `locale`, as a speaker of it sorts (ADM-ROUT02.7). */
export function placeOptionsOf(
  places: readonly AdminPlaceListItem[],
  locale: Locale,
): PlaceOption[] {
  const collator = new Intl.Collator(locale);
  return places
    .map((place) => ({ id: place.id, name: place.names[locale] }))
    .sort((first, second) => collator.compare(first.name, second.name));
}

function statusOf(error: unknown): number | undefined {
  return isApiError(error) ? error.status : undefined;
}

export function useRouteEditor() {
  const { t } = useTranslation('routes');
  const { locale } = useLocale();
  const { routeId = paths.route.newId } = useParams();
  const isNew = routeId === paths.route.newId;
  const routeQuery = useAdminRoute(isNew ? null : routeId);
  const placesQuery = useAdminPlaces();
  const { clear } = useSaveStatus();
  const routeStatus = statusOf(routeQuery.error);
  const placesStatus = statusOf(placesQuery.error);
  const statuses = [routeStatus, placesStatus];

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
  const route = isNew ? null : (routeQuery.data ?? null);
  const nameOf = (placeId: string) => places.find((place) => place.id === placeId)?.name;

  let title = t('form.editFallback');
  if (isNew) title = t('form.addTitle');
  else if (route) {
    const origin = nameOf(route.originPlaceId);
    const destination = nameOf(route.destinationPlaceId);
    // "Sửa tuyến: Huế → Hội An", the places in the language of the admin (ADM-ROUT02.4).
    if (origin !== undefined && destination !== undefined)
      title = t('form.editTitle', { name: t('route.name', { origin, destination }) });
  }

  const routeFailed =
    routeQuery.isError &&
    routeStatus !== HTTP_UNAUTHORIZED &&
    routeStatus !== HTTP_FORBIDDEN &&
    routeStatus !== HTTP_NOT_FOUND;
  const placesFailed =
    placesQuery.isError && placesStatus !== HTTP_UNAUTHORIZED && placesStatus !== HTTP_FORBIDDEN;

  return {
    /** Remounts the form on another route, so it starts from that route. */
    formKey: routeId,
    title,
    isNew,
    route,
    places,
    /** The form shows once the route, if any, and the places are there. */
    isReady: placesQuery.isSuccess && (isNew || route !== null),
    isLoading: (!isNew && routeQuery.isPending) || placesQuery.isPending,
    notFound: routeStatus === HTTP_NOT_FOUND,
    loadFailed: routeFailed,
    placesFailed: !routeFailed && placesFailed,
    forbidden: statuses.includes(HTTP_FORBIDDEN),
    reload: () => {
      if (routeQuery.isError) void routeQuery.refetch();
      if (placesQuery.isError) void placesQuery.refetch();
    },
  };
}
