// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { FLEET_TAG } from '~/lib/fleet/vehicle-type-schema';
import { INFO_PAGES_TAG } from '~/lib/info-pages/info-page-schema';
import { ROUTES_TAG } from '~/lib/routes/route-cache';
import { SITE_SETTINGS_TAGS } from '~/lib/site-settings/get-site-settings';
import {
  isAuthorizedRevalidation,
  MAX_REVALIDATION_TAGS,
  parseRevalidationTags,
  REVALIDATION_TAGS,
} from '~/lib/site-settings/revalidation';

// The allow list and the secret check of the revalidation webhook (API Contract "Webhook làm mới của web" of the plan
// of PCAR-8, NFR12): the body names 1 to 10 distinct tags of the allow list, and the caller proves it holds the secret
// with `Authorization: Bearer <secret>`.

// 32 ASCII characters are 32 bytes, the shortest secret the web accepts.
const SECRET = 'lantern-drivers-test-secret-0001';

describe('REVALIDATION_TAGS, the allow list', () => {
  test('holds the brand, the holiday theme, the routes, the information pages and the fleet', () => {
    expect(REVALIDATION_TAGS).toEqual(['brand', 'holiday-theme', 'routes', 'info-pages', 'fleet']);
  });

  test('holds the tag of the cached routes, so the webhook can refresh them', () => {
    expect(REVALIDATION_TAGS).toContain(ROUTES_TAG);
  });

  test('holds the tag of the cached information pages, so the webhook can refresh them', () => {
    expect(REVALIDATION_TAGS).toContain(INFO_PAGES_TAG);
  });

  test('holds the tag of the cached vehicle types, so the webhook can refresh them', () => {
    expect(REVALIDATION_TAGS).toContain(FLEET_TAG);
  });

  test('holds every tag of the cached site settings, so the webhook can refresh them', () => {
    for (const tag of SITE_SETTINGS_TAGS) expect(REVALIDATION_TAGS).toContain(tag);
  });
});

describe('parseRevalidationTags', () => {
  test('reads one tag of the allow list', () => {
    expect(parseRevalidationTags({ tags: ['holiday-theme'] })).toEqual(['holiday-theme']);
  });

  test('reads every tag of the allow list, in the order of the body', () => {
    expect(parseRevalidationTags({ tags: ['holiday-theme', 'brand'] })).toEqual([
      'holiday-theme',
      'brand',
    ]);
  });

  test('reads the routes tag, which the api sends after a route, a place or the exchange rate changes', () => {
    expect(parseRevalidationTags({ tags: ['routes'] })).toEqual(['routes']);
  });

  test('reads the tag of the information pages, which the api sends in a call of its own', () => {
    expect(parseRevalidationTags({ tags: ['info-pages'] })).toEqual(['info-pages']);
  });

  test('reads the tag of the fleet, which the api sends in a call of its own', () => {
    expect(parseRevalidationTags({ tags: ['fleet'] })).toEqual(['fleet']);
  });

  test('refuses a tag outside the allow list', () => {
    expect(parseRevalidationTags({ tags: ['brand', 'products'] })).toBeUndefined();
  });

  test('refuses a tag that differs only by case, as cache tags are case-sensitive', () => {
    expect(parseRevalidationTags({ tags: ['Brand'] })).toBeUndefined();
  });

  test('refuses an empty list', () => {
    expect(parseRevalidationTags({ tags: [] })).toBeUndefined();
  });

  test('refuses a tag named twice', () => {
    expect(parseRevalidationTags({ tags: ['brand', 'brand'] })).toBeUndefined();
  });

  test('refuses more than 10 tags', () => {
    expect(MAX_REVALIDATION_TAGS).toBe(10);
    const eleven = Array.from({ length: 11 }, (_, i) => (i % 2 ? 'brand' : 'holiday-theme'));
    expect(parseRevalidationTags({ tags: eleven })).toBeUndefined();
  });

  test.each([
    ['no body', undefined],
    ['null', null],
    ['a string', 'brand'],
    ['an array', ['brand']],
    ['an object with no tags', { tag: 'brand' }],
    ['tags that are not a list', { tags: 'brand' }],
    ['a tag that is not a string', { tags: [1] }],
  ])('refuses %s', (_, body) => {
    expect(parseRevalidationTags(body)).toBeUndefined();
  });
});

describe('isAuthorizedRevalidation', () => {
  test('accepts the secret as a bearer token', () => {
    expect(isAuthorizedRevalidation(`Bearer ${SECRET}`, SECRET)).toBe(true);
  });

  test('reads the scheme in any case, as HTTP does', () => {
    expect(isAuthorizedRevalidation(`bearer ${SECRET}`, SECRET)).toBe(true);
  });

  test('refuses a missing header', () => {
    expect(isAuthorizedRevalidation(null, SECRET)).toBe(false);
  });

  test('refuses another secret of the same length', () => {
    const other = `${SECRET.slice(0, -1)}2`;
    expect(isAuthorizedRevalidation(`Bearer ${other}`, SECRET)).toBe(false);
  });

  test('refuses a token that only starts with the secret', () => {
    expect(isAuthorizedRevalidation(`Bearer ${SECRET}x`, SECRET)).toBe(false);
  });

  test('refuses a prefix of the secret', () => {
    expect(isAuthorizedRevalidation(`Bearer ${SECRET.slice(0, 16)}`, SECRET)).toBe(false);
  });

  test('refuses an empty token', () => {
    expect(isAuthorizedRevalidation('Bearer ', SECRET)).toBe(false);
  });

  test('refuses the secret in another scheme', () => {
    expect(isAuthorizedRevalidation(`Basic ${SECRET}`, SECRET)).toBe(false);
  });

  test('refuses the secret with no scheme', () => {
    expect(isAuthorizedRevalidation(SECRET, SECRET)).toBe(false);
  });
});
