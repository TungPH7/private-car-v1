import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api/api-error';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { DEMO_AN } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';

import { getDriver, getDriverPhoto, isDriverConflict } from './drivers';

// The drivers of the admin (API Contract "Tài xế của admin" and "Ảnh chân dung" of docs/specs/PCAR-154/plan.md). What
// the pages do with them is tested on the pages, in src/app/routes/fleet/.

describe('getDriver', () => {
  it('refuses an answer that is not the contract', async () => {
    server.use(
      http.get('*/v1/admin/drivers/:id', () =>
        HttpResponse.json({ ...DEMO_AN, homePlace: 'somewhere' }),
      ),
    );

    await expect(getDriver(DEMO_AN.id)).rejects.toMatchObject({ kind: 'validation' });
  });
});

describe('getDriverPhoto', () => {
  it('AC20 reads the small photo with the token of the session, not from its link alone', async () => {
    configureApiAuth({ getAccessToken: () => 'made-up' });
    let asked: { path: string; accessToken: string | null } | undefined;
    server.use(
      http.get('*/v1/admin/driver-photos/:file', ({ request }) => {
        asked = {
          path: new URL(request.url).pathname,
          accessToken: request.headers.get('X-Access-Token'),
        };
        return new HttpResponse('jpeg', {
          headers: { 'Content-Type': 'image/jpeg' },
        });
      }),
    );

    const photo = await getDriverPhoto(DEMO_AN.photo.key);

    resetApiAuth();
    expect(photo.type).toBe('image/jpeg');
    expect(photo.size).toBe('jpeg'.length);
    expect(asked?.path).toMatch(/\/v1\/admin\/driver-photos\/a{32}-small\.jpg$/);
    expect(asked?.accessToken).toBe('made-up');
  });
});

describe('isDriverConflict', () => {
  const errorOf = (status: number, code: string) =>
    new ApiError({ kind: 'http', message: 'refused', status, code });

  it('knows a driver saved elsewhere from any other failure', () => {
    expect(isDriverConflict(errorOf(409, 'OPTIMISTIC_LOCK_CONFLICT'))).toBe(true);
    expect(isDriverConflict(errorOf(409, 'OTHER'))).toBe(false);
    expect(isDriverConflict(errorOf(400, 'OPTIMISTIC_LOCK_CONFLICT'))).toBe(false);
    expect(isDriverConflict(new Error('no answer'))).toBe(false);
  });
});
