import { useEffect, useMemo } from 'react';

import { type AdminPlaceListItem, useAdminPlaces } from '@/features/places/api/places';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { type Locale, locales } from '@/lib/i18n/config';
import { useLocale } from '@/lib/i18n/use-locale';

// The logic of the place list (ADM-ROUT03.5–.9): the places A to Z by their name in the language of the admin, the name
// in its other language under it, and what a failed load does. place-list.tsx only lays it out.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** A place as a row shows it: its name in the language of the admin, and in the other language of the admin. */
export interface PlaceRowModel {
  place: AdminPlaceListItem;
  name: string;
  otherName: string;
  /** The other language of the admin, the lang of `otherName`. */
  otherLocale: Locale;
}

/** The rows of `places`, A to Z by their name in `locale`, as a speaker of it sorts. */
export function placeRows(places: readonly AdminPlaceListItem[], locale: Locale): PlaceRowModel[] {
  const other = locales.find((candidate) => candidate !== locale) ?? locale;
  const collator = new Intl.Collator(locale);
  return places
    .map((place) => ({
      place,
      name: place.names[locale],
      otherName: place.names[other],
      otherLocale: other,
    }))
    .sort((first, second) => collator.compare(first.name, second.name));
}

export function usePlaceList() {
  const query = useAdminPlaces();
  const { locale } = useLocale();
  const loadStatus = isApiError(query.error) ? query.error.status : undefined;

  // Signed out, or the session ended, while the list loads: sign in again, then the admin comes back to this page.
  useEffect(() => {
    if (loadStatus === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
  }, [loadStatus]);

  const rows = useMemo(() => placeRows(query.data ?? [], locale), [query.data, locale]);

  return {
    rows,
    isLoading: query.isPending,
    isEmpty: query.isSuccess && rows.length === 0,
    loadFailed: query.isError && loadStatus !== HTTP_UNAUTHORIZED && loadStatus !== HTTP_FORBIDDEN,
    forbidden: loadStatus === HTTP_FORBIDDEN,
    reload: () => void query.refetch(),
  };
}
