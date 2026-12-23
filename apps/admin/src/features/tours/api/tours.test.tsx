import { renderHook } from '@testing-library/react';
import { type PropsWithChildren } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { adminPlacesKeys, getAdminPlace, getAdminPlaces } from '@/features/places/api/places';
import {
  ADMIN_TOURS,
  CITY_TOUR,
  CITY_TOUR_ID,
  DA_NANG_AIRPORT_ID,
  HAI_VAN_ID,
} from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { createTestQueryClient } from '@/testing/render';

import {
  adminToursKeys,
  createTour,
  getAdminTour,
  getAdminTours,
  isTourConflict,
  isTourOrderStale,
  saveTourOrder,
  type TourInput,
  tourSlugTakenOf,
  updateTour,
  useSaveTour,
  useSaveTourOrder,
} from './tours';

// The tours of the admin (API Contract "Tour của admin" of docs/specs/PCAR-104/plan.md): the list and its order, and one
// tour as its form reads and saves it.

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

/** The body of POST and PUT for CITY_TOUR, as the form sends it: publishedAt is of the api only. */
function cityTourInput(): TourInput {
  const { startPlaceId, durationMinutes, prices, isVisible, itinerary } = CITY_TOUR;
  const translations = Object.fromEntries(
    Object.entries(CITY_TOUR.translations).map(([locale, translation]) => [
      locale,
      Object.fromEntries(Object.entries(translation).filter(([name]) => name !== 'publishedAt')),
    ]),
  );
  return {
    startPlaceId,
    durationMinutes,
    prices,
    isVisible,
    coverImageId: null,
    itinerary,
    translations,
  } as unknown as TourInput;
}

describe('getAdminTour', () => {
  it('reads one tour of GET /api/v1/admin/tours/{tourId}, its itinerary, its 6 translations and its version', async () => {
    const tour = await getAdminTour(CITY_TOUR_ID);

    expect(tour).toMatchObject({
      id: CITY_TOUR_ID,
      durationMinutes: 480,
      isVisible: true,
      version: 7,
    });
    expect(tour.itinerary).toEqual([
      {
        kind: 'TEXT',
        time: '08:00',
        texts: { en: 'Pick-up at your hotel', vi: 'Đón tại khách sạn' },
      },
      { kind: 'PLACE', time: '08:30', placeId: HAI_VAN_ID },
      { kind: 'TEXT', time: null, texts: { en: 'Lunch' } },
    ]);
    expect(Object.keys(tour.translations)).toEqual(['en', 'vi', 'ko', 'zh', 'ja', 'fr']);
  });

  it('rejects an answer that is not a tour', async () => {
    server.use(
      http.get(`*/v1/admin/tours/${CITY_TOUR_ID}`, () =>
        HttpResponse.json({ ...CITY_TOUR, itinerary: [{ kind: 'PLACE', time: null }] }),
      ),
    );

    await expect(getAdminTour(CITY_TOUR_ID)).rejects.toMatchObject({ kind: 'validation' });
  });
});

describe('createTour and updateTour', () => {
  it('AC15 sends the tour and its 6 translations to POST /api/v1/admin/tours', async () => {
    const sent = vi.fn<(body: unknown) => void>();
    server.use(
      http.post('*/v1/admin/tours', async ({ request }) => {
        sent(await request.json());
        return HttpResponse.json({ ...CITY_TOUR, version: 0 }, { status: 201 });
      }),
    );

    const tour = await createTour(cityTourInput());

    expect(sent).toHaveBeenCalledWith(cityTourInput());
    expect(tour.version).toBe(0);
  });

  it('sends the version the form read to PUT /api/v1/admin/tours/{tourId}', async () => {
    const sent = vi.fn<(body: unknown) => void>();
    server.use(
      http.put('*/v1/admin/tours/:tourId', async ({ request, params }) => {
        sent({ id: params['tourId'], body: await request.json() });
        // A save may raise the version by more than 1.
        return HttpResponse.json({ ...CITY_TOUR, version: 9 });
      }),
    );

    const tour = await updateTour(CITY_TOUR_ID, { ...cityTourInput(), version: 7 });

    expect(sent).toHaveBeenCalledWith({
      id: CITY_TOUR_ID,
      body: { ...cityTourInput(), version: 7 },
    });
    expect(tour.version).toBe(9);
  });

  it('tells a tour saved elsewhere, 409 OPTIMISTIC_LOCK_CONFLICT, from a slug taken, 409 TOUR_SLUG_TAKEN', async () => {
    server.use(
      http.put('*/v1/admin/tours/:tourId', () =>
        HttpResponse.json({ status: 409, code: 'OPTIMISTIC_LOCK_CONFLICT' }, { status: 409 }),
      ),
      http.post('*/v1/admin/tours', () =>
        HttpResponse.json(
          { status: 409, code: 'TOUR_SLUG_TAKEN', locale: 'vi', slug: 'hue-city-tour-3-diem' },
          { status: 409 },
        ),
      ),
    );

    const conflict: unknown = await updateTour(CITY_TOUR_ID, {
      ...cityTourInput(),
      version: 6,
    }).catch((caught: unknown) => caught);
    const taken: unknown = await createTour(cityTourInput()).catch((caught: unknown) => caught);

    expect(isTourConflict(conflict)).toBe(true);
    expect(tourSlugTakenOf(conflict)).toBeNull();
    expect(isTourConflict(taken)).toBe(false);
    expect(tourSlugTakenOf(taken)).toEqual({ locale: 'vi', slug: 'hue-city-tour-3-diem' });
    expect(tourSlugTakenOf(new Error('offline'))).toBeNull();
  });
});

describe('useSaveTour', () => {
  it('adds a new tour, caches it as the api returned it, and reloads the list', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(adminToursKeys.all, await getAdminTours());
    const { result } = renderHook(() => useSaveTour(), { wrapper: wrapperWith(queryClient) });

    const saved = await result.current.mutateAsync({
      tourId: null,
      input: cityTourInput(),
      version: 0,
    });

    expect(queryClient.getQueryData(adminToursKeys.detail(saved.id))).toEqual(saved);
    expect(queryClient.getQueryState(adminToursKeys.all)?.isInvalidated).toBe(true);
  });

  it('saves a tour with the version the form read', async () => {
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useSaveTour(), { wrapper: wrapperWith(queryClient) });

    const saved = await result.current.mutateAsync({
      tourId: CITY_TOUR_ID,
      input: cityTourInput(),
      version: 7,
    });

    expect(saved).toMatchObject({ id: CITY_TOUR_ID, version: 8 });
    expect(queryClient.getQueryData(adminToursKeys.detail(CITY_TOUR_ID))).toEqual(saved);
  });

  // A place names the tours using it, each a link to its form (ADM-ROUT04.18): back from there, the page of the place
  // must not name a tour that no longer uses it.
  it('forgets what uses each place, which a saved tour may change', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(adminPlacesKeys.list(), await getAdminPlaces());
    queryClient.setQueryData(
      adminPlacesKeys.detail(DA_NANG_AIRPORT_ID),
      await getAdminPlace(DA_NANG_AIRPORT_ID),
    );
    const { result } = renderHook(() => useSaveTour(), { wrapper: wrapperWith(queryClient) });

    await result.current.mutateAsync({ tourId: CITY_TOUR_ID, input: cityTourInput(), version: 7 });

    expect(queryClient.getQueryState(adminPlacesKeys.list())?.isInvalidated).toBe(true);
    expect(queryClient.getQueryData(adminPlacesKeys.detail(DA_NANG_AIRPORT_ID))).toBeUndefined();
  });
});
