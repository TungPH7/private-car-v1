import { useEffect, useState } from 'react';

import { type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';

import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

// The logic of a list whose order on the web the admin sets with Up and Down, then "Save order": the Routes page
// (ADM-ROUT01.5–.13) and the Day trips page (ADM-TRIP01.5–.13). It holds the items in the order on screen, whether
// "Save order" has anything to save, and what a failed load or save says. The page only lays it out.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** The step of a move: Up is one place nearer the top of the list, Down one place further. */
export const MOVE = { up: -1, down: 1 } as const;
export type Move = (typeof MOVE)[keyof typeof MOVE];

/** The message of a failed save, as a key that the namespace of each page has. */
export const SAVE_ERROR = {
  forbidden: 'errors.forbidden',
  stale: 'errors.stale',
  failed: 'errors.saveFailed',
} as const;

export type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/** Whether a failed save was refused because the list on screen is no longer the saved one. */
export type IsStale = (error: unknown) => boolean;

interface Identified {
  id: string;
}

/**
 * What a failed save says: no right for a 403, reload a stale list for a 409 that `isStale` knows, and check the
 * network then try again for anything else. A 401 says nothing: the admin goes to sign in again instead.
 */
export function saveErrorKey(error: unknown, isStale: IsStale): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isStale(error)) return SAVE_ERROR.stale;
  return SAVE_ERROR.failed;
}

/**
 * The items in the order of `ids`. An item the order does not name, such as one a background reload brought, goes last,
 * so a save still sends every item; an id of an item that is gone is skipped.
 */
export function arrange<T extends Identified>(items: readonly T[], ids: readonly string[]): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const ordered = ids.flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
  const named = new Set(ids);
  return [...ordered, ...items.filter((item) => !named.has(item.id))];
}

/** `ids` with `id` swapped with its neighbour `step` places away, or null when there is none. */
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

/** Where a moved item is now, for the status a screen reader reads after a move. */
export interface MoveAnnouncement<T> {
  item: T;
  position: number;
  count: number;
}

export interface OrderedListOptions<T extends Identified> {
  /** The saved list, in its saved order. */
  query: UseQueryResult<T[]>;
  /** Saves the ids of every item in their new order; once saved, the cached list takes it. */
  save: UseMutationResult<void, Error, readonly string[]>;
  isStale: IsStale;
}

export function useOrderedList<T extends Identified>({
  query,
  save,
  isStale,
}: OrderedListOptions<T>) {
  const { savedAt, markSaved, clear } = useSaveStatus();
  // The ids in the order on screen, or null while it is the saved order.
  const [order, setOrder] = useState<string[] | null>(null);
  const [announcement, setAnnouncement] = useState<MoveAnnouncement<T> | null>(null);

  const saved = query.data ?? [];
  const items = order ? arrange(saved, order) : saved;
  const ids = items.map((item) => item.id);
  const changed = !sameOrder(
    ids,
    saved.map((item) => item.id),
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
    const item = items.find((candidate) => candidate.id === id);
    if (!next || !item) return;
    setOrder(next);
    setAnnouncement({ item, position: next.indexOf(id) + 1, count: next.length });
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
    items,
    isLoading: query.isPending,
    loadFailed: query.isError && loadStatus !== HTTP_UNAUTHORIZED && loadStatus !== HTTP_FORBIDDEN,
    forbidden: loadStatus === HTTP_FORBIDDEN,
    reload,
    move,
    announcement,
    changed,
    isSaving: save.isPending,
    submit,
    saveErrorKey: save.isError ? saveErrorKey(save.error, isStale) : null,
    savedAt,
  };
}
