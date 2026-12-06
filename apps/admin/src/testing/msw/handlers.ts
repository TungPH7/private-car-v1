import { http, HttpResponse } from 'msw';

import { ADMIN_PROFILE, apiTokenPair, SITE_SETTINGS } from '@/testing/api-fixtures';

// Default happy-path API handlers, in the shape the Java API sends (`apps/api`, PCAR-4), so the
// api layer's boundary validation runs against the real contract. Wildcard origins (`*/path`)
// match regardless of the configured base URL. Tests override per-case via `server.use(...)`.
export const handlers = [
  http.get('*/v1/users/me', () => HttpResponse.json(ADMIN_PROFILE)),
  http.post('*/v1/auth/tokens', () =>
    HttpResponse.json(apiTokenPair('test-access', 'test-refresh')),
  ),
  http.post('*/v1/auth/revocations', () => new HttpResponse(null, { status: 204 })),
  http.get('*/v1/site-settings', () => HttpResponse.json(SITE_SETTINGS)),
  // Not the API: Caddy, or the dev server, answers it (src/config/runtime-config.ts).
  http.get('*/runtime-config.json', () => HttpResponse.json({ webUrl: 'http://localhost:3000' })),
];
