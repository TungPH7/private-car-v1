import { renderHook } from '@testing-library/react';
import { type PropsWithChildren } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { ADMIN_TOURS } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { createTestQueryClient } from '@/testing/render';

import {
  adminToursKeys,
  getAdminTours,
  isTourOrderStale,
  saveTourOrder,
  useSaveTourOrder,
} from './tours';

// The tours of the admin (API Contract "Tour của admin" of docs/specs/PCAR-104/plan.md): the list and its order.

const [HUE_CITY, BA_NA_HILLS, DRAFT] = ADMIN_TOURS.tours.map((tour) => tour.id) as [
  string,
  string,
  string,
];

function wrapperWith(queryClient = createTestQueryClient()) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function answerTours(body: JsonBodyType, status = 200) {
  server.use(http.get('*/v1/admin/tours', () => HttpResponse.json(body, { status })));
}

describe('getAdminTours', () => {
  it('reads every tour of GET /api/v1/admin/tours, hidden ones included', async () => {
    const tours = await getAdminTours();

    expect(tours.map((tour) => tour.id)).toEqual([HUE_CITY, BA_NA_HILLS, DRAFT]);
    expect(tours[1]).toMatchObject({
      names: { en: 'Ba Na Hills Tour from Da Nang', vi: null },
      startPlace: { vi: 'Đà Nẵng' },
      durationMinutes: 420,
      prices: [{ vehicleType: 'seat-4', vnd: 1000000 }],
      isVisible: false,
      publishedLocales: ['en'],
    });
    expect(tours[2]?.coverImage).toBeNull();
  });

  it('shows a cover through GET /api/v1/media/{key}.jpg of the api', async () => {
    const [tour] = await getAdminTours();

    expect(tour?.coverImage?.url).toBe(
      'http://localhost:3000/v1/media/5eed0000000000000000000000000010.jpg',
    );
  });

  it('orders the tours by position', async () => {
    answerTours({ tours: [...ADMIN_TOURS.tours].reverse() });

    const tours = await getAdminTours();

    expect(tours.map((tour) => tour.position)).toEqual([1, 2, 3]);
  });

  it('leaves out a language the web does not have', async () => {
    answerTours({ tours: [{ ...ADMIN_TOURS.tours[0], publishedLocales: ['en', 'de', 'vi'] }] });

    const [tour] = await getAdminTours();

    expect(tour?.publishedLocales).toEqual(['en', 'vi']);
  });

  it('rejects an answer that is not a list of tours', async () => {
    answerTours({ tours: [{ id: HUE_CITY }] });

    await expect(getAdminTours()).rejects.toMatchObject({ kind: 'validation' });
  });
});

describe('saveTourOrder', () => {
  it('AC14 sends every tour id, in the new order, to PUT /api/v1/admin/tour-order', async () => {
    const save = vi.fn<(body: unknown) => void>();
    server.use(
      http.put('*/v1/admin/tour-order', async ({ request }) => {
        save(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await saveTourOrder([BA_NA_HILLS, HUE_CITY, DRAFT]);

    expect(save).toHaveBeenCalledWith({ tourIds: [BA_NA_HILLS, HUE_CITY, DRAFT] });
  });

  it('tells a stale order, 409 TOUR_ORDER_STALE, from another failure', async () => {
    server.use(
      http.put('*/v1/admin/tour-order', () =>
        HttpResponse.json({ status: 409, code: 'TOUR_ORDER_STALE' }, { status: 409 }),
      ),
    );

    const error: unknown = await saveTourOrder([HUE_CITY]).catch((caught: unknown) => caught);

    expect(isTourOrderStale(error)).toBe(true);
    expect(isTourOrderStale(new Error('offline'))).toBe(false);
  });
});

describe('useSaveTourOrder', () => {
  it('puts the cached list in the saved order, numbered from 1', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(adminToursKeys.all, await getAdminTours());
    const { result } = renderHook(() => useSaveTourOrder(), { wrapper: wrapperWith(queryClient) });

    await result.current.mutateAsync([DRAFT, HUE_CITY, BA_NA_HILLS]);

    const cached = queryClient.getQueryData<Awaited<ReturnType<typeof getAdminTours>>>(
      adminToursKeys.all,
    );
    expect(cached?.map((tour) => [tour.id, tour.position])).toEqual([
      [DRAFT, 1],
      [HUE_CITY, 2],
      [BA_NA_HILLS, 3],
    ]);
  });

  it('AC18 leaves the cached list as it was when the api refuses', async () => {
    server.use(
      http.put('*/v1/admin/tour-order', () =>
        HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }),
      ),
    );
    const queryClient = createTestQueryClient();
    const tours = await getAdminTours();
    queryClient.setQueryData(adminToursKeys.all, tours);
    const { result } = renderHook(() => useSaveTourOrder(), { wrapper: wrapperWith(queryClient) });

    await expect(result.current.mutateAsync([DRAFT, HUE_CITY, BA_NA_HILLS])).rejects.toMatchObject({
      status: 403,
    });
    expect(queryClient.getQueryData(adminToursKeys.all)).toEqual(tours);
  });
});
