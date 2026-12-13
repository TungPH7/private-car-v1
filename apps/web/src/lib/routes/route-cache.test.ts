// @vitest-environment node
import { describe, expect, test } from 'vitest';

import {
  LastGoodStore,
  ROUTE_PAGES_LAST_GOOD_MAX,
  ROUTES_FALLBACK_LIFE,
  ROUTES_FRESH_LIFE,
  ROUTES_TAG,
  ROUTES_TIMEOUT_MS,
} from '~/lib/routes/route-cache';

// The cache rules of the routes on the web (section "Dữ liệu tuyến trên web" of the plan of PCAR-52, NFR1, NFR3): one
// tag for every route datum, 2 seconds for the api, 15 minutes for an answer and 60 seconds for a fallback, and a
// bounded store of the last good answers.

describe('the cache rules of the routes', () => {
  test('tags every route datum routes, the tag the api sends after a change', () => {
    expect(ROUTES_TAG).toBe('routes');
  });

  test('waits 2 seconds for the api (NFR3)', () => {
    expect(ROUTES_TIMEOUT_MS).toBe(2000);
  });

  test('keeps an answer of the api 15 minutes, and a fallback 60 seconds (NFR1, NFR3)', () => {
    expect(ROUTES_FRESH_LIFE).toEqual({ revalidate: 900 });
    expect(ROUTES_FALLBACK_LIFE).toEqual({ revalidate: 60, expire: 60 });
  });

  test('keeps at most 2,000 route pages', () => {
    expect(ROUTE_PAGES_LAST_GOOD_MAX).toBe(2000);
  });
});

describe('LastGoodStore', () => {
  test('returns the value kept for a key, and undefined for another', () => {
    const store = new LastGoodStore<string>(3);

    store.set('en/hue-to-hoi-an', 'route');

    expect(store.get('en/hue-to-hoi-an')).toBe('route');
    expect(store.get('vi/hue-to-hoi-an')).toBeUndefined();
  });

  test('replaces the value of a key it already holds, with no second entry', () => {
    const store = new LastGoodStore<string>(3);

    store.set('en/a', 'old');
    store.set('en/a', 'new');

    expect(store.get('en/a')).toBe('new');
    expect(store.size).toBe(1);
  });

  test('drops the oldest entry when a new key comes and the store is full', () => {
    const store = new LastGoodStore<number>(ROUTE_PAGES_LAST_GOOD_MAX);
    for (let index = 0; index < ROUTE_PAGES_LAST_GOOD_MAX; index += 1)
      store.set(`en/r${index}`, index);

    store.set('en/new', -1);

    expect(store.size).toBe(ROUTE_PAGES_LAST_GOOD_MAX);
    expect(store.get('en/r0')).toBeUndefined();
    expect(store.get('en/r1')).toBe(1);
    expect(store.get('en/new')).toBe(-1);
  });

  test('counts a key written again as the newest, so it outlives the keys written after it first', () => {
    const store = new LastGoodStore<string>(2);
    store.set('en/a', 'a');
    store.set('en/b', 'b');

    store.set('en/a', 'a2');
    store.set('en/c', 'c');

    expect(store.get('en/a')).toBe('a2');
    expect(store.get('en/b')).toBeUndefined();
  });

  test('forgets a key, as when the api says the route is gone', () => {
    const store = new LastGoodStore<string>(2);
    store.set('en/a', 'a');

    store.delete('en/a');

    expect(store.get('en/a')).toBeUndefined();
    expect(store.size).toBe(0);
  });

  test('refuses a size under 1', () => {
    expect(() => new LastGoodStore<string>(0)).toThrow(RangeError);
  });
});
