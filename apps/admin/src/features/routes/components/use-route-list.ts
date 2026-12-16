import { useEffect, useState } from 'react';

import { type ParseKeys } from 'i18next';

import {
  type AdminRouteListItem,
  isRouteOrderStale,
  useAdminRoutes,
  useSaveRouteOrder,
} from '@/features/routes/api/routes';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

// The logic of the route list (ADM-ROUT01.5–.13): the routes in the order on screen, the moves of Up and Down, whether
// "Save order" has anything to save, and what a failed load or save says. route-list.tsx only lays it out.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** The step of a move: Up is one place nearer the top of the list, Down one place further. */
export const MOVE = { up: -1, down: 1 } as const;
export type Move = (typeof MOVE)[keyof typeof MOVE];

/** The message of a failed save (ADM-ROUT01.12), as a key of the routes namespace. */
export const SAVE_ERROR = {
  forbidden: 'errors.forbidden',
  stale: 'errors.stale',
  failed: 'errors.saveFailed',
} as const satisfies Record<string, ParseKeys<'routes'>>;

export type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says: no right for a 403 (AC44), reload a stale list for a 409 ROUTE_ORDER_STALE, and check the
 * network then try again for anything else. A 401 says nothing: the admin goes to sign in again instead.
 */
export function saveErrorKey(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isRouteOrderStale(error)) return SAVE_ERROR.stale;
  return SAVE_ERROR.failed;
}

/**
 * The routes in the order of `routeIds`. A route the order does not name, such as one a background reload brought, goes
 * last, so a save still sends every route; an id of a route that is gone is skipped.
 */
export function arrange(
  routes: readonly AdminRouteListItem[],
  routeIds: readonly string[],
): AdminRouteListItem[] {
  const byId = new Map(routes.map((route) => [route.id, route]));
  const ordered = routeIds.flatMap((id) => {
    const route = byId.get(id);
    return route ? [route] : [];
  });
  const named = new Set(routeIds);
  return [...ordered, ...routes.filter((route) => !named.has(route.id))];
}

/** `ids` with the route `id` swapped with its neighbour `step` places away, or null when there is none. */
export function moved(ids: readonly string[], id: string, step: Move): string[] | null {
  const from = ids.indexOf(id);
  const to = from + step;
  const neighbour = from < 0 ? undefined : ids[to];
  if (neighbour === undefined) return null;
  const next = [...ids];
  next[from] = neighbour;
  next[to] = id;
  return next;
}

function sameOrder(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((id, index) => id === second[index]);
}

/** Where a moved route is now, for the status a screen reader reads after a move (ADM-ROUT01.7). */
export interface MoveAnnouncement {
  route: AdminRouteListItem;
  position: number;
  count: number;
}

export function useRouteList() {
  const query = useAdminRoutes();
  const save = useSaveRouteOrder();
  const { savedAt, markSaved, clear } = useSaveStatus();
  // The ids in the order on screen, or null while it is the saved order.
  const [order, setOrder] = useState<string[] | null>(null);
  const [announcement, setAnnouncement] = useState<MoveAnnouncement | null>(null);

  const saved = query.data ?? [];
  const routes = order ? arrange(saved, order) : saved;
  const ids = routes.map((route) => route.id);
  const changed = !sameOrder(
    ids,
    saved.map((route) => route.id),
  );
  const loadStatus = isApiError(query.error) ? query.error.status : undefined;

  // The save status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  // Signed out, or the session ended, while the list loads: sign in again, then the admin comes back to this page.
  useEffect(() => {
    if (loadStatus === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
  }, [loadStatus]);

  function move(id: string, step: Move) {
    const next = moved(ids, id, step);
    const route = routes.find((candidate) => candidate.id === id);
    if (!next || !route) return;
    setOrder(next);
    setAnnouncement({ route, position: next.indexOf(id) + 1, count: next.length });
    // A message of the last save no longer speaks of the order on screen.
    save.reset();
  }

  function submit() {
    if (!changed || save.isPending) return;
    save.mutate(ids, {
      onSuccess: () => {
        // 204 has no body: the time of the save is the time of the device.
        markSaved(new Date().toISOString());
        setOrder(null);
      },
      onError: (error) => {
        if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
      },
    });
  }

  /** Back to the saved order of a fresh list, after a stale save or a failed load. */
  function reload() {
    setOrder(null);
    setAnnouncement(null);
    save.reset();
    void query.refetch();
  }

  return {
    routes,
    isLoading: query.isPending,
    loadFailed: query.isError && loadStatus !== HTTP_UNAUTHORIZED && loadStatus !== HTTP_FORBIDDEN,
    forbidden: loadStatus === HTTP_FORBIDDEN,
    reload,
    move,
    announcement,
    changed,
    isSaving: save.isPending,
    submit,
    saveErrorKey: save.isError ? saveErrorKey(save.error) : null,
    savedAt,
  };
}
