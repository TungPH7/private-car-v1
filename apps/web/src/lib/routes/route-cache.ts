import type { RevalidationTag } from '~/lib/site-settings/revalidation';

/**
 * The cache rules of the routes on the web (section "Dữ liệu tuyến trên web" of the plan of PCAR-52, NFR1, NFR3), shared
 * by `getRouteList()` and `getRoute()`.
 */

/** One tag for every route datum: routes, places, prices, translations, order, slug redirects and exchange rate. */
export const ROUTES_TAG = 'routes' as const satisfies RevalidationTag;

/** How long a page waits for the api, with no retry while it renders (NFR3). */
export const ROUTES_TIMEOUT_MS = 2000;

/** An answer of the api stays 15 minutes, the safety net when the webhook does not reach the web (NFR1). */
export const ROUTES_FRESH_LIFE = { revalidate: 900 };

/** A fallback stays 60 seconds at most, so the page asks the api again soon after it is back (NFR3). */
export const ROUTES_FALLBACK_LIFE = { revalidate: 60, expire: 60 };

/** The most route pages whose last good answer the web keeps in memory. */
export const ROUTE_PAGES_LAST_GOOD_MAX = 2000;

/**
 * The last good answers of the api, kept in the memory of this server so that a later error of the api does not take
 * them away (NFR3). The store holds at most `maxSize` keys: a new key on a full store drops the oldest one, and a key
 * written again counts as the newest. It holds public data, the same for every visitor, never data of a request.
 */
export class LastGoodStore<V> {
  readonly #entries = new Map<string, V>();
  readonly #maxSize: number;

  constructor(maxSize: number) {
    if (!Number.isInteger(maxSize) || maxSize < 1) {
      throw new RangeError(`A store of last good answers holds at least 1 entry, not ${maxSize}`);
    }
    this.#maxSize = maxSize;
  }

  get size(): number {
    return this.#entries.size;
  }

  get(key: string): V | undefined {
    return this.#entries.get(key);
  }

  set(key: string, value: V): void {
    // A Map iterates in insertion order: deleting first moves the key to the end, as the newest.
    this.#entries.delete(key);
    if (this.#entries.size >= this.#maxSize) {
      const oldest = this.#entries.keys().next();
      if (!oldest.done) this.#entries.delete(oldest.value);
    }
    this.#entries.set(key, value);
  }

  delete(key: string): void {
    this.#entries.delete(key);
  }
}
