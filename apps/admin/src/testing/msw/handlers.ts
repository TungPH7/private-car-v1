import { http, HttpResponse } from 'msw';

import {
  ABOUT_PAGE,
  ADMIN_INFO_PAGES,
  ADMIN_PLACES,
  ADMIN_PROFILE,
  ADMIN_ROUTES,
  ADMIN_TOURS,
  ADMIN_DRIVERS,
  ADMIN_VEHICLE_TYPES,
  AIRPORT_ROUTE,
  AIRPORT_ROUTE_ID,
  CITY_TOUR,
  CITY_TOUR_ID,
  DA_NANG_AIRPORT,
  DA_NANG_AIRPORT_ID,
  HAI_VAN_PASS,
  HAI_VAN_PASS_ID,
  apiTokenPair,
  BRAND,
  CANCELLATION_PAGE,
  CONTACT_SETTINGS,
  EXCHANGE_RATE,
  FAQ_ITEMS,
  HOLIDAY_THEMES,
  holidayThemeSelection,
  HOURLY_PACKAGES,
  savedBrand,
  savedContactSettings,
  savedExchangeRate,
  savedFaqItem,
  savedHourlyPackages,
  savedInfoPage,
  savedPlace,
  savedRoute,
  NEW_DRIVER_ID,
  savedDriver,
  savedVehicleType,
  SEAT_4,
  SEAT_7,
  SITE_SETTINGS,
  UPLOADED_IMAGE,
} from '@/testing/api-fixtures';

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
  http.get('*/v1/holiday-themes', () => HttpResponse.json(HOLIDAY_THEMES)),
  http.put('*/v1/site-settings/holiday-theme', async ({ request }) => {
    const { code } = (await request.json()) as { code: string };
    return HttpResponse.json(holidayThemeSelection(code));
  }),
  http.get('*/v1/admin/routes', () => HttpResponse.json(ADMIN_ROUTES)),
  http.put('*/v1/admin/route-order', () => new HttpResponse(null, { status: 204 })),
  http.get('*/v1/admin/tours', () => HttpResponse.json(ADMIN_TOURS)),
  http.put('*/v1/admin/tour-order', () => new HttpResponse(null, { status: 204 })),
  http.get(`*/v1/admin/tours/${CITY_TOUR_ID}`, () => HttpResponse.json(CITY_TOUR)),
  http.post('*/v1/admin/tours', async ({ request }) => {
    const body = (await request.json()) as Parameters<typeof savedRoute>[1];
    const id = '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead99';
    return HttpResponse.json(savedRoute(id, body), {
      status: 201,
      headers: { Location: `/api/v1/admin/tours/${id}` },
    });
  }),
  http.put('*/v1/admin/tours/:tourId', async ({ request, params }) => {
    const body = (await request.json()) as Parameters<typeof savedRoute>[1] & { version: number };
    return HttpResponse.json(savedRoute(String(params['tourId']), body, body.version + 1));
  }),
  http.get(`*/v1/admin/routes/${AIRPORT_ROUTE_ID}`, () => HttpResponse.json(AIRPORT_ROUTE)),
  http.post('*/v1/admin/routes', async ({ request }) => {
    const body = (await request.json()) as Parameters<typeof savedRoute>[1];
    const id = '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead88';
    return HttpResponse.json(savedRoute(id, body), {
      status: 201,
      headers: { Location: `/api/v1/admin/routes/${id}` },
    });
  }),
  http.put('*/v1/admin/routes/:routeId', async ({ request, params }) => {
    const body = (await request.json()) as Parameters<typeof savedRoute>[1] & { version: number };
    return HttpResponse.json(savedRoute(String(params['routeId']), body, body.version + 1));
  }),
  http.get('*/v1/admin/exchange-rate', () => HttpResponse.json(EXCHANGE_RATE)),
  http.put('*/v1/admin/exchange-rate', async ({ request }) => {
    const { vndPerUsd, version } = (await request.json()) as {
      vndPerUsd: number | null;
      version: number;
    };
    return HttpResponse.json(savedExchangeRate(vndPerUsd, version));
  }),
  http.get('*/v1/admin/hourly-packages', () => HttpResponse.json(HOURLY_PACKAGES)),
  http.put('*/v1/admin/hourly-packages', async ({ request }) => {
    const body = (await request.json()) as Parameters<typeof savedHourlyPackages>[0];
    return HttpResponse.json(savedHourlyPackages(body));
  }),
  http.get('*/v1/admin/info-pages', () => HttpResponse.json(ADMIN_INFO_PAGES)),
  http.get('*/v1/admin/info-pages/about', () => HttpResponse.json(ABOUT_PAGE)),
  http.get('*/v1/admin/info-pages/cancellation-policy', () => HttpResponse.json(CANCELLATION_PAGE)),
  http.put('*/v1/admin/info-pages/:page', async ({ request, params }) => {
    const body = (await request.json()) as Parameters<typeof savedInfoPage>[1];
    return HttpResponse.json(savedInfoPage(String(params['page']), body));
  }),
  http.get('*/v1/admin/faq-items', () => HttpResponse.json(FAQ_ITEMS)),
  http.post('*/v1/admin/faq-items', async ({ request }) => {
    const body = (await request.json()) as Parameters<typeof savedFaqItem>[1];
    return HttpResponse.json(savedFaqItem('01970000-0000-7000-8000-000000001099', body), {
      status: 201,
    });
  }),
  http.put('*/v1/admin/faq-items/:itemId', async ({ request, params }) => {
    const body = (await request.json()) as Parameters<typeof savedFaqItem>[1];
    return HttpResponse.json(savedFaqItem(String(params['itemId']), body));
  }),
  http.delete('*/v1/admin/faq-items/:itemId', () => new HttpResponse(null, { status: 204 })),
  http.put('*/v1/admin/faq-list', () => new HttpResponse(null, { status: 204 })),
  http.get('*/v1/admin/vehicle-types', () => HttpResponse.json(ADMIN_VEHICLE_TYPES)),
  http.get('*/v1/admin/vehicle-types/seat-4', () => HttpResponse.json(SEAT_4)),
  http.get('*/v1/admin/vehicle-types/seat-7', () => HttpResponse.json(SEAT_7)),
  http.put('*/v1/admin/vehicle-types/:code', async ({ request, params }) => {
    const body = (await request.json()) as Parameters<typeof savedVehicleType>[1];
    return HttpResponse.json(savedVehicleType(String(params['code']), body));
  }),
  http.get('*/v1/admin/drivers', () => HttpResponse.json(ADMIN_DRIVERS)),
  http.get('*/v1/admin/drivers/:driverId', ({ params }) => {
    const driver = ADMIN_DRIVERS.drivers.find(({ id }) => id === params['driverId']);
    return driver === undefined
      ? HttpResponse.json({ code: 'RESOURCE_NOT_FOUND', status: 404 }, { status: 404 })
      : HttpResponse.json(driver);
  }),
  http.post('*/v1/admin/drivers', async ({ request }) => {
    const body = (await request.json()) as Parameters<typeof savedDriver>[1];
    return HttpResponse.json(savedDriver(NEW_DRIVER_ID, body), { status: 201 });
  }),
  http.put('*/v1/admin/drivers/:driverId', async ({ request, params }) => {
    const body = (await request.json()) as Parameters<typeof savedDriver>[1];
    return HttpResponse.json(savedDriver(String(params['driverId']), body));
  }),
  http.post('*/v1/admin/driver-photos', () => HttpResponse.json(UPLOADED_IMAGE, { status: 201 })),
  http.get(
    '*/v1/admin/driver-photos/:file',
    () => new HttpResponse('jpeg', { headers: { 'Content-Type': 'image/jpeg' } }),
  ),
  http.get('*/v1/admin/brand', () => HttpResponse.json(BRAND)),
  http.put('*/v1/admin/brand', async ({ request }) => {
    const body = (await request.json()) as Parameters<typeof savedBrand>[0];
    return HttpResponse.json(savedBrand(body));
  }),
  http.get('*/v1/admin/contact-settings', () => HttpResponse.json(CONTACT_SETTINGS)),
  http.put('*/v1/admin/contact-settings', async ({ request }) => {
    const body = (await request.json()) as Parameters<typeof savedContactSettings>[0];
    return HttpResponse.json(savedContactSettings(body));
  }),
  http.get('*/v1/admin/places', () => HttpResponse.json(ADMIN_PLACES)),
  http.get(`*/v1/admin/places/${DA_NANG_AIRPORT_ID}`, () => HttpResponse.json(DA_NANG_AIRPORT)),
  http.get(`*/v1/admin/places/${HAI_VAN_PASS_ID}`, () => HttpResponse.json(HAI_VAN_PASS)),
  http.delete('*/v1/admin/places/:placeId', () => new HttpResponse(null, { status: 204 })),
  http.post('*/v1/admin/places', async ({ request }) => {
    const body = (await request.json()) as Parameters<typeof savedPlace>[1];
    const id = '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead77';
    return HttpResponse.json(savedPlace(id, body), {
      status: 201,
      headers: { Location: `/api/v1/admin/places/${id}` },
    });
  }),
  http.put('*/v1/admin/places/:placeId', async ({ request, params }) => {
    const body = (await request.json()) as Parameters<typeof savedPlace>[1] & { version: number };
    return HttpResponse.json(savedPlace(String(params['placeId']), body, body.version + 1));
  }),
  http.post('*/v1/admin/images', () => HttpResponse.json(UPLOADED_IMAGE, { status: 201 })),
  // Not the API: Caddy, or the dev server, answers it (src/config/runtime-config.ts).
  http.get('*/runtime-config.json', () => HttpResponse.json({ webUrl: 'http://localhost:3000' })),
];
