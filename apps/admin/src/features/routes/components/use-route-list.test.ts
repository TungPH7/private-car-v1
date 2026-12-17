import { describe, expect, it } from 'vitest';

import { type AdminRouteListItem } from '@/features/routes/api/routes';
import { ApiError } from '@/lib/api/api-error';

import { arrange, MOVE, moved, SAVE_ERROR, saveErrorKey } from './use-route-list';

function route(id: string): AdminRouteListItem {
  const name = { en: id, vi: id, ko: id, zh: id, ja: id, fr: id };
  return {
    id,
    position: 1,
    origin: name,
    destination: name,
    distanceKm: 120,
    durationMinutes: 180,
    prices: [],
    isVisible: true,
    publishedLocales: [],
    coverImage: null,
  };
}

describe('moved', () => {
  it('swaps a route with the one above it, or below it', () => {
    expect(moved(['a', 'b', 'c'], 'b', MOVE.up)).toEqual(['b', 'a', 'c']);
    expect(moved(['a', 'b', 'c'], 'b', MOVE.down)).toEqual(['a', 'c', 'b']);
  });

  it('moves nothing past either end, nor a route that is not in the list', () => {
    expect(moved(['a', 'b'], 'a', MOVE.up)).toBeNull();
    expect(moved(['a', 'b'], 'b', MOVE.down)).toBeNull();
    expect(moved(['a', 'b'], 'x', MOVE.down)).toBeNull();
  });
});

describe('arrange', () => {
  it('puts the routes in the order of the ids', () => {
    const routes = [route('a'), route('b'), route('c')];

    expect(arrange(routes, ['c', 'a', 'b']).map(({ id }) => id)).toEqual(['c', 'a', 'b']);
  });

  it('puts last a route the order does not name, and skips an id of a route that is gone', () => {
    const routes = [route('a'), route('b'), route('new')];

    expect(arrange(routes, ['b', 'gone', 'a']).map(({ id }) => id)).toEqual(['b', 'a', 'new']);
  });
});

describe('saveErrorKey', () => {
  it('says nothing of a 401, since the admin signs in again', () => {
    expect(saveErrorKey(new ApiError({ kind: 'http', message: '', status: 401 }))).toBeNull();
  });

  it('tells a refusal, a stale list and any other failure apart', () => {
    expect(saveErrorKey(new ApiError({ kind: 'http', message: '', status: 403 }))).toBe(
      SAVE_ERROR.forbidden,
    );
    expect(
      saveErrorKey(
        new ApiError({ kind: 'http', message: '', status: 409, code: 'ROUTE_ORDER_STALE' }),
      ),
    ).toBe(SAVE_ERROR.stale);
    expect(saveErrorKey(new ApiError({ kind: 'network', message: '' }))).toBe(SAVE_ERROR.failed);
  });
});
