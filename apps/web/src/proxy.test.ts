// @vitest-environment node
import { NextRequest } from 'next/server';
import { describe, expect, test } from 'vitest';

import proxy from '~/proxy';

// The routing of the web (ADR-0004, SEO section of the SPEC of PCAR-8): `/` moves for good to `/en` with its query,
// a first segment that is no supported language is the English 404, and a path with a language goes on. The E2E of
// AC14 and AC15 check the same on the running server.

const ORIGIN = 'https://site.example.test';
const request = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(new URL(path, ORIGIN), { headers });

describe('proxy', () => {
  test('AC14 answers / with a 308 to /en', () => {
    const response = proxy(request('/'));

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe(`${ORIGIN}/en`);
  });

  test('AC14 keeps the query of / when it moves to /en', () => {
    const response = proxy(request('/?gclid=test-123&utm_source=google&utm_medium=cpc'));

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe(
      `${ORIGIN}/en?gclid=test-123&utm_source=google&utm_medium=cpc`,
    );
  });

  test('AC14 does not guess the language from the browser', () => {
    const response = proxy(request('/', { 'accept-language': 'ko-KR,ko;q=0.9' }));

    expect(response.headers.get('location')).toBe(`${ORIGIN}/en`);
  });

  test('AC15 rewrites an unsupported prefix to the English page of the same path, which answers 404', () => {
    const response = proxy(request('/de/foo?x=1'));

    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-rewrite')).toBe(`${ORIGIN}/en/de/foo?x=1`);
  });

  test('lets a path with a supported language go on, with no redirect and no language cookie', () => {
    for (const path of ['/en', '/vi', '/ko', '/zh/x', '/ja', '/fr']) {
      const response = proxy(request(path, { 'accept-language': 'de' }));

      expect(response.headers.get('location'), path).toBeNull();
      expect(response.headers.get('set-cookie'), path).toBeNull();
    }
  });

  test('sends no Link header of alternates: hreflang lives in the <head> of each page', () => {
    const response = proxy(request('/en'));

    expect(response.headers.get('link')).toBeNull();
  });
});
