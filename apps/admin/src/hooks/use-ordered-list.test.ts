import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api/api-error';

import { arrange, MOVE, moved, SAVE_ERROR, saveErrorKey } from './use-ordered-list';

// The rules of a list the admin orders (ADM-ROUT01, ADM-TRIP01). What the page does with them is tested with the list
// of each page: route-list.test.tsx and tour-list.test.tsx.

const STALE = 'LIST_ORDER_STALE';
const isStale = (error: unknown) => error instanceof ApiError && error.code === STALE;

const items = (...ids: string[]) => ids.map((id) => ({ id }));

describe('moved', () => {
  it('swaps an item with the one above it, or below it', () => {
    expect(moved(['a', 'b', 'c'], 'b', MOVE.up)).toEqual(['b', 'a', 'c']);
    expect(moved(['a', 'b', 'c'], 'b', MOVE.down)).toEqual(['a', 'c', 'b']);
  });

  it('moves nothing past either end, nor an item that is not in the list', () => {
    expect(moved(['a', 'b'], 'a', MOVE.up)).toBeNull();
    expect(moved(['a', 'b'], 'b', MOVE.down)).toBeNull();
    expect(moved(['a', 'b'], 'x', MOVE.down)).toBeNull();
  });
});

describe('arrange', () => {
  it('puts the items in the order of the ids', () => {
    expect(arrange(items('a', 'b', 'c'), ['c', 'a', 'b'])).toEqual(items('c', 'a', 'b'));
  });

  it('puts last an item the order does not name, and skips an id of an item that is gone', () => {
    expect(arrange(items('a', 'b', 'new'), ['b', 'gone', 'a'])).toEqual(items('b', 'a', 'new'));
  });
});

describe('saveErrorKey', () => {
  it('says nothing of a 401, since the admin signs in again', () => {
    const error = new ApiError({ kind: 'http', message: '', status: 401 });

    expect(saveErrorKey(error, isStale)).toBeNull();
  });

  it('tells a refusal, a stale list and any other failure apart', () => {
    const refused = new ApiError({ kind: 'http', message: '', status: 403 });
    const stale = new ApiError({ kind: 'http', message: '', status: 409, code: STALE });
    const offline = new ApiError({ kind: 'network', message: '' });

    expect(saveErrorKey(refused, isStale)).toBe(SAVE_ERROR.forbidden);
    expect(saveErrorKey(stale, isStale)).toBe(SAVE_ERROR.stale);
    expect(saveErrorKey(offline, isStale)).toBe(SAVE_ERROR.failed);
  });
});
