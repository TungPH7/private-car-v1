import { useEffect, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';

import { paths } from '@/config/paths';
import {
  type AdminPlace,
  forgetAdminPlace,
  type PlaceUses,
  placeUsesOf,
  useDeletePlace,
} from '@/features/places/api/places';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { STATUS_NOTICE } from '@/stores/ui/ui-slice';
import { useSaveStatus } from '@/stores/ui/use-save-status';

// The logic of the delete area of a place (ADM-ROUT04.17, .18; AC37 of PCAR-52, AC17 of PCAR-104). A place that routes or
// tours use is not deleted: the area names them, and no dialog opens. Any other place asks first; once deleted, the
// Places page opens and says so on the status line. place-delete.tsx lays it out.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;

/** Why a delete did not go, other than the routes and tours using the place. */
export const DELETE_ERROR = {
  failed: 'failed',
  forbidden: 'forbidden',
} as const;

export type DeleteErrorKey = (typeof DELETE_ERROR)[keyof typeof DELETE_ERROR];

/** The state the delete gives the Places page, so it says "Đã xóa địa điểm" once it opens. */
interface PlaceDeletedState {
  placeDeleted: true;
}

const PLACE_DELETED_STATE: PlaceDeletedState = { placeDeleted: true };

function isPlaceDeletedState(state: unknown): state is PlaceDeletedState {
  return typeof state === 'object' && state !== null && 'placeDeleted' in state;
}

export function usePlaceDelete(place: AdminPlace) {
  const navigate = useNavigate();
  const remove = useDeletePlace();
  const [confirmOpen, setConfirmOpen] = useState(false);
  // What keeps the place: the uses the page read, or the ones a 409 named when a route or a tour took it since.
  const [blockedBy, setBlockedBy] = useState<PlaceUses | null>(null);
  const [errorKey, setErrorKey] = useState<DeleteErrorKey | null>(null);
  const [deleted, setDeleted] = useState(false);
  const queryClient = useQueryClient();
  const placeId = place.id;

  // Once deleted, the cache forgets the place when its page closes, not before (useDeletePlace).
  useEffect(() => {
    if (!deleted) return undefined;
    return () => forgetAdminPlace(queryClient, placeId);
  }, [deleted, queryClient, placeId]);

  function goToPlaces() {
    setDeleted(true);
    void navigate(paths.places.getHref(), { state: PLACE_DELETED_STATE });
  }

  function requestDelete() {
    setErrorKey(null);
    if (place.usedByRoutes.length > 0 || place.usedByTours.length > 0) {
      setBlockedBy({ routes: place.usedByRoutes, tours: place.usedByTours });
      return;
    }
    setBlockedBy(null);
    setConfirmOpen(true);
  }

  function confirmDelete() {
    if (remove.isPending) return;
    remove.mutate(place.id, {
      onSuccess: goToPlaces,
      onError: (error) => {
        setConfirmOpen(false);
        const status = isApiError(error) ? error.status : undefined;
        // Deleted somewhere else already: the place is gone, as asked.
        if (status === HTTP_NOT_FOUND) {
          goToPlaces();
          return;
        }
        // Signed out, or the session ended: sign in again, then the admin comes back to this page.
        if (status === HTTP_UNAUTHORIZED) {
          getApiAuth().onUnauthorized();
          return;
        }
        const uses = placeUsesOf(error);
        if (uses) setBlockedBy(uses);
        else setErrorKey(status === HTTP_FORBIDDEN ? DELETE_ERROR.forbidden : DELETE_ERROR.failed);
      },
    });
  }

  return {
    confirmOpen,
    requestDelete,
    confirmDelete,
    cancelDelete: () => setConfirmOpen(false),
    isDeleting: remove.isPending,
    blockedBy,
    errorKey,
  };
}

/**
 * On the Places page: "Đã xóa địa điểm" on the status line when the delete opened it, until the page closes. Whether
 * the line says it now, for the line of the page below 761px.
 */
export function usePlaceDeletedNotice(): boolean {
  const location = useLocation();
  const navigate = useNavigate();
  const { notice, markNotice, clear } = useSaveStatus();
  const deleted = isPlaceDeletedState(location.state);

  // The status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  useEffect(() => {
    if (!deleted) return;
    markNotice(STATUS_NOTICE.placeDeleted);
    // Once said, the state leaves the history entry, so a reload does not say it again.
    void navigate(location.pathname, { replace: true, state: null });
  }, [deleted, location.pathname, markNotice, navigate]);

  return notice === STATUS_NOTICE.placeDeleted;
}
