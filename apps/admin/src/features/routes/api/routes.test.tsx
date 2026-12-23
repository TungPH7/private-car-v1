import { renderHook } from '@testing-library/react';
import { type PropsWithChildren } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { adminPlacesKeys, getAdminPlace, getAdminPlaces } from '@/features/places/api/places';
import {
  ADMIN_ROUTES,
  AIRPORT_ROUTE,
  AIRPORT_ROUTE_ID,
  DA_NANG_AIRPORT_ID,
} from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { createTestQueryClient } from '@/testing/render';

import {
  adminRoutesKeys,
  createRoute,
  getAdminRoute,
  getAdminRoutes,
  isRouteConflict,
  isRouteOrderStale,
  type RouteInput,
  saveRouteOrder,
  slugTakenOf,
  updateRoute,
  useSaveRoute,
  useSaveRouteOrder,
} from './routes';

// The routes of the admin (API Contract "Tuyến của admin" of docs/specs/PCAR-52/plan.md): the list and its order, and
// one route: read, added and saved.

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

/** The body of POST and PUT for AIRPORT_ROUTE, as the form sends it. */
function airportInput(): RouteInput {
  const { translations } = AIRPORT_ROUTE;
  // Every field of the translation but publishedAt, which only the api writes.
  const inputOf = (translation: (typeof translations)[keyof typeof translations]) => ({
    status: translation.status,
    slug: translation.slug,
    name: translation.name,
    seoTitle: translation.seoTitle,
    seoDescription: translation.seoDescription,
    intro: translation.intro,
    included: translation.included,
    excluded: translation.excluded,
  });
  return {
    originPlaceId: AIRPORT_ROUTE.originPlaceId,
    destinationPlaceId: AIRPORT_ROUTE.destinationPlaceId,
    distanceKm: 30,
    durationMinutes: 45,
    prices: [
      { vehicleType: 'seat-4', vnd: 800000 },
      { vehicleType: 'seat-7', vnd: 1000000 },
    ],
    isVisible: true,
    coverImageId: null,
    stopPlaceIds: AIRPORT_ROUTE.stopPlaceIds,
    translations: {
      en: inputOf(translations.en),
      vi: inputOf(translations.vi),
      ko: inputOf(translations.ko),
      zh: inputOf(translations.zh),
      ja: inputOf(translations.ja),
      fr: inputOf(translations.fr),
    },
  } as RouteInput;
}

describe('getAdminRoute', () => {
  it('reads one route of GET /api/v1/admin/routes/{routeId}, its 6 translations and its version included', async () => {
    const route = await getAdminRoute(AIRPORT_ROUTE_ID);

    expect(route).toMatchObject({
      id: AIRPORT_ROUTE_ID,
      distanceKm: 30,
      isVisible: true,
      coverImage: null,
      version: 7,
    });
    expect(Object.keys(route.translations)).toEqual(['en', 'vi', 'ko', 'zh', 'ja', 'fr']);
    expect(route.translations.en.publishedAt).toBe('2026-12-10T03:00:00Z');
  });

  it('rejects an answer that is not a route', async () => {
    server.use(
      http.get(`*/v1/admin/routes/${AIRPORT_ROUTE_ID}`, () =>
        HttpResponse.json({
          ...AIRPORT_ROUTE,
          translations: { en: AIRPORT_ROUTE.translations.en },
        }),
      ),
    );

    await expect(getAdminRoute(AIRPORT_ROUTE_ID)).rejects.toMatchObject({ kind: 'validation' });
  });
});

describe('createRoute and updateRoute', () => {
  it('sends the route and its 6 translations to POST /api/v1/admin/routes', async () => {
    const sent = vi.fn<(body: unknown) => void>();
    server.use(
      http.post('*/v1/admin/routes', async ({ request }) => {
        sent(await request.json());
        return HttpResponse.json({ ...AIRPORT_ROUTE, version: 0 }, { status: 201 });
      }),
    );

    const route = await createRoute(airportInput());

    expect(sent).toHaveBeenCalledWith(airportInput());
    expect(route.version).toBe(0);
  });

  it('sends the version the form read to PUT /api/v1/admin/routes/{routeId}', async () => {
    const sent = vi.fn<(body: unknown) => void>();
    server.use(
      http.put('*/v1/admin/routes/:routeId', async ({ request, params }) => {
        sent({ id: params['routeId'], body: await request.json() });
        return HttpResponse.json({ ...AIRPORT_ROUTE, version: 8 });
      }),
    );

    const route = await updateRoute(AIRPORT_ROUTE_ID, { ...airportInput(), version: 7 });

    expect(sent).toHaveBeenCalledWith({
      id: AIRPORT_ROUTE_ID,
      body: { ...airportInput(), version: 7 },
    });
    expect(route.version).toBe(8);
  });

  it('tells a route saved elsewhere, 409 OPTIMISTIC_LOCK_CONFLICT, from a slug taken, 409 ROUTE_SLUG_TAKEN', async () => {
    server.use(
      http.put('*/v1/admin/routes/:routeId', () =>
        HttpResponse.json({ status: 409, code: 'OPTIMISTIC_LOCK_CONFLICT' }, { status: 409 }),
      ),
      http.post('*/v1/admin/routes', () =>
        HttpResponse.json(
          { status: 409, code: 'ROUTE_SLUG_TAKEN', locale: 'vi', slug: 'hue-di-hoi-an' },
          { status: 409 },
        ),
      ),
    );

    const conflict: unknown = await updateRoute(AIRPORT_ROUTE_ID, {
      ...airportInput(),
      version: 6,
    }).catch((caught: unknown) => caught);
    const taken: unknown = await createRoute(airportInput()).catch((caught: unknown) => caught);

    expect(isRouteConflict(conflict)).toBe(true);
    expect(slugTakenOf(conflict)).toBeNull();
    expect(isRouteConflict(taken)).toBe(false);
    expect(slugTakenOf(taken)).toEqual({ locale: 'vi', slug: 'hue-di-hoi-an' });
    expect(slugTakenOf(new Error('offline'))).toBeNull();
  });
});

describe('useSaveRoute', () => {
  it('adds a new route, caches it as the api returned it, and reloads the list', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(adminRoutesKeys.all, await getAdminRoutes());
    const { result } = renderHook(() => useSaveRoute(), { wrapper: wrapperWith(queryClient) });

    const saved = await result.current.mutateAsync({
      routeId: null,
      input: airportInput(),
      version: 0,
    });

    expect(queryClient.getQueryData(adminRoutesKeys.detail(saved.id))).toEqual(saved);
    expect(queryClient.getQueryState(adminRoutesKeys.all)?.isInvalidated).toBe(true);
  });

  it('saves a route with the version the form read', async () => {
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useSaveRoute(), { wrapper: wrapperWith(queryClient) });

    const saved = await result.current.mutateAsync({
      routeId: AIRPORT_ROUTE_ID,
      input: airportInput(),
      version: 7,
    });

    expect(saved).toMatchObject({ id: AIRPORT_ROUTE_ID, version: 8 });
    expect(queryClient.getQueryData(adminRoutesKeys.detail(AIRPORT_ROUTE_ID))).toEqual(saved);
  });

  // A place names the routes using it, each a link to its form (ADM-ROUT04.18): back from there, the page of the place
  // must not name a route that no longer uses it.
  it('forgets what uses each place, which a saved route may change', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(adminPlacesKeys.list(), await getAdminPlaces());
    queryClient.setQueryData(
      adminPlacesKeys.detail(DA_NANG_AIRPORT_ID),
      await getAdminPlace(DA_NANG_AIRPORT_ID),
    );
    const { result } = renderHook(() => useSaveRoute(), { wrapper: wrapperWith(queryClient) });

    await result.current.mutateAsync({
      routeId: AIRPORT_ROUTE_ID,
      input: airportInput(),
      version: 7,
    });

    expect(queryClient.getQueryState(adminPlacesKeys.list())?.isInvalidated).toBe(true);
    expect(queryClient.getQueryData(adminPlacesKeys.detail(DA_NANG_AIRPORT_ID))).toBeUndefined();
  });
});
