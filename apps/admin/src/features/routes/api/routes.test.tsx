import { renderHook } from '@testing-library/react';
import { type PropsWithChildren } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { ADMIN_ROUTES } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { createTestQueryClient } from '@/testing/render';

import {
  adminRoutesKeys,
  getAdminRoutes,
  isRouteOrderStale,
  saveRouteOrder,
  useSaveRouteOrder,
} from './routes';

// The routes of the admin (API Contract "Tuyến của admin" of docs/specs/PCAR-52/plan.md): the list and its order.

const [HUE_HOI_AN, DA_NANG_HOI_AN, HUE_DA_NANG] = ADMIN_ROUTES.routes.map((route) => route.id) as [
  string,
  string,
  string,
];

function wrapperWith(queryClient = createTestQueryClient()) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function answerRoutes(body: JsonBodyType, status = 200) {
  server.use(http.get('*/v1/admin/routes', () => HttpResponse.json(body, { status })));
}

describe('getAdminRoutes', () => {
  it('reads every route of GET /api/v1/admin/routes, hidden ones included', async () => {
    const routes = await getAdminRoutes();

    expect(routes.map((route) => route.id)).toEqual([HUE_HOI_AN, DA_NANG_HOI_AN, HUE_DA_NANG]);
    expect(routes[1]).toMatchObject({
      origin: { vi: 'Đà Nẵng' },
      destination: { vi: 'Hội An' },
      distanceKm: 30,
      durationMinutes: 45,
      prices: [{ vehicleType: 'seat-4', vnd: 800000 }],
      isVisible: false,
      publishedLocales: ['en'],
    });
    expect(routes[2]?.coverImage).toBeNull();
  });

  it('shows a cover through GET /api/v1/media/{key}.jpg of the api', async () => {
    const [route] = await getAdminRoutes();

    expect(route?.coverImage?.url).toBe(
      'http://localhost:3000/v1/media/5eed0000000000000000000000000001.jpg',
    );
  });

  it('orders the routes by position', async () => {
    answerRoutes({ routes: [...ADMIN_ROUTES.routes].reverse() });

    const routes = await getAdminRoutes();

    expect(routes.map((route) => route.position)).toEqual([1, 2, 3]);
  });

  it('leaves out a language the web does not have', async () => {
    answerRoutes({
      routes: [{ ...ADMIN_ROUTES.routes[0], publishedLocales: ['en', 'de', 'vi'] }],
    });

    const [route] = await getAdminRoutes();

    expect(route?.publishedLocales).toEqual(['en', 'vi']);
  });

  it('rejects an answer that is not a list of routes', async () => {
    answerRoutes({ routes: [{ id: HUE_HOI_AN }] });

    await expect(getAdminRoutes()).rejects.toMatchObject({ kind: 'validation' });
  });
});

describe('saveRouteOrder', () => {
  it('sends every route id, in the new order, to PUT /api/v1/admin/route-order', async () => {
    const save = vi.fn<(body: unknown) => void>();
    server.use(
      http.put('*/v1/admin/route-order', async ({ request }) => {
        save(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await saveRouteOrder([DA_NANG_HOI_AN, HUE_HOI_AN, HUE_DA_NANG]);

    expect(save).toHaveBeenCalledWith({ routeIds: [DA_NANG_HOI_AN, HUE_HOI_AN, HUE_DA_NANG] });
  });

  it('tells a stale order, 409 ROUTE_ORDER_STALE, from another failure', async () => {
    server.use(
      http.put('*/v1/admin/route-order', () =>
        HttpResponse.json({ status: 409, code: 'ROUTE_ORDER_STALE' }, { status: 409 }),
      ),
    );

    const error: unknown = await saveRouteOrder([HUE_HOI_AN]).catch((caught: unknown) => caught);

    expect(isRouteOrderStale(error)).toBe(true);
    expect(isRouteOrderStale(new Error('offline'))).toBe(false);
  });
});

describe('useSaveRouteOrder', () => {
  it('puts the cached list in the saved order, numbered from 1', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(adminRoutesKeys.all, await getAdminRoutes());
    const { result } = renderHook(() => useSaveRouteOrder(), {
      wrapper: wrapperWith(queryClient),
    });

    await result.current.mutateAsync([HUE_DA_NANG, HUE_HOI_AN, DA_NANG_HOI_AN]);

    const cached = queryClient.getQueryData<Awaited<ReturnType<typeof getAdminRoutes>>>(
      adminRoutesKeys.all,
    );
    expect(cached?.map((route) => [route.id, route.position])).toEqual([
      [HUE_DA_NANG, 1],
      [HUE_HOI_AN, 2],
      [DA_NANG_HOI_AN, 3],
    ]);
  });

  it('leaves the cached list as it was when the api refuses', async () => {
    server.use(
      http.put('*/v1/admin/route-order', () =>
        HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }),
      ),
    );
    const queryClient = createTestQueryClient();
    const routes = await getAdminRoutes();
    queryClient.setQueryData(adminRoutesKeys.all, routes);
    const { result } = renderHook(() => useSaveRouteOrder(), {
      wrapper: wrapperWith(queryClient),
    });

    await expect(
      result.current.mutateAsync([HUE_DA_NANG, HUE_HOI_AN, DA_NANG_HOI_AN]),
    ).rejects.toMatchObject({ status: 403 });
    expect(queryClient.getQueryData(adminRoutesKeys.all)).toEqual(routes);
  });
});
