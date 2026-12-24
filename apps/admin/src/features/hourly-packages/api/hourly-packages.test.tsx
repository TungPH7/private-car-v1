import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/api-error';
import { HOURLY_PACKAGES } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';

import { getHourlyPackages, isHourlyPackagesConflict, saveHourlyPackages } from './hourly-packages';

// The hourly packages of the admin (API Contract "Gói thuê theo giờ của admin" of docs/specs/PCAR-104/plan.md), with
// hourly-hire:manage.

const PATH = '*/v1/admin/hourly-packages';

describe('getHourlyPackages', () => {
  it('reads the packages in the order of the web, their version and when they were saved', async () => {
    expect(await getHourlyPackages()).toEqual(HOURLY_PACKAGES);
  });

  it('reads packages never saved from the admin, with no time of a save', async () => {
    server.use(
      http.get(PATH, () => HttpResponse.json({ packages: [], version: 0, updatedAt: null })),
    );

    expect(await getHourlyPackages()).toEqual({ packages: [], version: 0, updatedAt: null });
  });

  it('refuses an answer that is not the contract', async () => {
    server.use(http.get(PATH, () => HttpResponse.json({ ...HOURLY_PACKAGES, version: null })));

    await expect(getHourlyPackages()).rejects.toMatchObject({ kind: 'validation' });
  });
});

describe('saveHourlyPackages', () => {
  it('sends every package and the version the page read, and reads the saved ones back', async () => {
    const sent = vi.fn();
    server.use(
      http.put(PATH, async ({ request }) => {
        sent(await request.json());
        return HttpResponse.json({ ...HOURLY_PACKAGES, version: 4 });
      }),
    );
    const update = {
      packages: [
        {
          hours: 4,
          kmLimit: 50,
          prices: [
            {
              vehicleType: 'seat-4' as const,
              vnd: 800000,
              extraHourVnd: null,
              extraKmVnd: null,
            },
          ],
        },
      ],
      version: 3,
    };

    const saved = await saveHourlyPackages(update);

    expect(sent).toHaveBeenCalledWith(update);
    expect(saved.version).toBe(4);
  });
});

describe('isHourlyPackagesConflict', () => {
  const httpError = (status: number, code: string) =>
    new ApiError({ kind: 'http', status, code, message: 'refused' });

  it('tells a 409 OPTIMISTIC_LOCK_CONFLICT from any other failure', () => {
    expect(isHourlyPackagesConflict(httpError(409, 'OPTIMISTIC_LOCK_CONFLICT'))).toBe(true);
    expect(isHourlyPackagesConflict(httpError(409, 'TOUR_ORDER_STALE'))).toBe(false);
    expect(isHourlyPackagesConflict(httpError(400, 'OPTIMISTIC_LOCK_CONFLICT'))).toBe(false);
    expect(isHourlyPackagesConflict(new Error('offline'))).toBe(false);
  });
});
