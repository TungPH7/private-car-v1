// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { findMoreRoutes, findReturnTrip } from '../../src/lib/routes/route-links';
import { driverListResponseSchema } from '../../src/lib/fleet/driver-schema';
import { vehicleTypeListResponseSchema } from '../../src/lib/fleet/vehicle-type-schema';
import {
  routeDetailResponseSchema,
  routeListResponseSchema,
} from '../../src/lib/routes/route-schema';
import { siteSettingsSchema } from '../../src/lib/site-settings/site-settings-schema';
import { tourDetailResponseSchema, tourListResponseSchema } from '../../src/lib/tours/tour-schema';
import { MEASURED_ROUTE_SLUG, MEASURED_TOUR_SLUG } from './measured-pages.cjs';
import { handleStubRequest, SITE_SETTINGS_PATH } from './stub-api.mjs';

const JPEG_START = [0xff, 0xd8];

/** Calls the handler of the stub with a request of `method` and `url`, and returns what it answered. */
function call(method, url) {
  const answer = { status: 0, headers: {}, body: '' };
  handleStubRequest(
    { method, url },
    {
      writeHead(status, headers) {
        answer.status = status;
        answer.headers = headers;
      },
      end(body) {
        answer.body = body;
      },
    },
  );
  return answer;
}

const json = (answer) => JSON.parse(answer.body);

/** Every image key a response of the routes names: covers and the images of the stops. */
function imageKeysOf(routes) {
  return routes.flatMap((route) => [
    ...(route.coverImage ? [route.coverImage.key] : []),
    ...(route.stops ?? []).flatMap((stop) => (stop.image ? [stop.image.key] : [])),
  ]);
}

describe('handleStubRequest', () => {
  it('answers the site settings of the API Contract, with all seven contact channels', () => {
    const answer = call('GET', SITE_SETTINGS_PATH);

    expect(answer.status).toBe(200);
    expect(answer.headers['Cache-Control']).toBe('no-cache');
    const settings = siteSettingsSchema.parse(JSON.parse(answer.body));
    expect(Object.keys(settings.contactChannels).sort()).toEqual([
      'kakaotalk',
      'line',
      'messenger',
      'phone',
      'wechat',
      'whatsapp',
      'zalo',
    ]);
  });

  it('answers the 404 problem of the api to any other request', () => {
    const answer = call('POST', SITE_SETTINGS_PATH);

    expect(answer.status).toBe(404);
    expect(answer.headers['Content-Type']).toBe('application/problem+json');
    expect(JSON.parse(answer.body)).toMatchObject({ status: 404, instance: SITE_SETTINGS_PATH });
  });
});

describe('the routes of the stub api (AC32, NFR8 of PCAR-52; NFR6 of PCAR-140)', () => {
  it('lists the measured route first, and each route once, in English', () => {
    const answer = call('GET', '/api/v1/routes?locale=en');

    expect(answer.status).toBe(200);
    expect(answer.headers['Cache-Control']).toBe('no-cache');
    const list = routeListResponseSchema.parse(json(answer));
    expect(list.locale).toBe('en');
    expect(list.localesWithRoutes).toEqual(['en']);
    expect(list.routes).toHaveLength(5);
    expect(list.routes[0]?.slug).toBe(MEASURED_ROUTE_SLUG);
    expect(new Set(list.routes.map((route) => route.id)).size).toBe(5);
    expect(new Set(list.routes.map((route) => route.slug)).size).toBe(5);
  });

  it('gives the page of the measured route three other routes from its origin, each with a cover', () => {
    const { routes } = routeListResponseSchema.parse(json(call('GET', '/api/v1/routes?locale=en')));
    const moreRoutes = findMoreRoutes(routes, routes[0]);

    expect(moreRoutes).toHaveLength(3);
    expect(moreRoutes.every((route) => route.coverImage !== null)).toBe(true);
  });

  it('gives the page of the measured route the way back, Hoi An to Da Nang Airport', () => {
    const { routes } = routeListResponseSchema.parse(json(call('GET', '/api/v1/routes?locale=en')));
    const returnTrip = findReturnTrip(routes, routes[0]);

    expect(returnTrip?.origin.name).toBe('Hoi An');
    expect(returnTrip?.destination.name).toBe('Da Nang Airport');
  });

  it('lists no route in a language with no published route, as the api does', () => {
    const list = routeListResponseSchema.parse(json(call('GET', '/api/v1/routes?locale=ja')));

    expect(list.locale).toBe('ja');
    expect(list.localesWithRoutes).toEqual(['en']);
    expect(list.routes).toEqual([]);
  });

  it.each(['/api/v1/routes?locale=xx', '/api/v1/routes', `/api/v1/routes/${MEASURED_ROUTE_SLUG}`])(
    'answers 400 VALIDATION_FAILED to %s, with no language of the web',
    (url) => {
      const answer = call('GET', url);

      expect(answer.status).toBe(400);
      expect(answer.headers['Content-Type']).toBe('application/problem+json');
      expect(json(answer)).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
    },
  );

  it('gives the measured route with every block, and three stops with an image and a description', () => {
    const answer = call('GET', `/api/v1/routes/${MEASURED_ROUTE_SLUG}?locale=en`);

    expect(answer.status).toBe(200);
    const { route } = routeDetailResponseSchema.parse(json(answer));
    expect(route.slug).toBe(MEASURED_ROUTE_SLUG);
    expect(route.origin.isAirport).toBe(true);
    expect(route.prices.map((price) => price.vehicleType)).toEqual(['seat-4', 'seat-7']);
    expect(route.included.length).toBeGreaterThan(0);
    expect(route.excluded.length).toBeGreaterThan(0);
    expect(route.airportPickup).not.toBeNull();
    expect(route.intro).not.toBeNull();
    expect(route.coverImage).not.toBeNull();
    expect(route.stops).toHaveLength(3);
    expect(new Set(route.stops.map((stop) => stop.id)).size).toBe(3);
    expect(route.stops.every((stop) => stop.image !== null && stop.description !== null)).toBe(
      true,
    );
  });

  it('gives the measured route the same summary in the list and on its page', () => {
    const list = routeListResponseSchema.parse(json(call('GET', '/api/v1/routes?locale=en')));
    const { route } = routeDetailResponseSchema.parse(
      json(call('GET', `/api/v1/routes/${MEASURED_ROUTE_SLUG}?locale=en`)),
    );

    expect(list.routes[0]).toEqual({
      id: route.id,
      slug: route.slug,
      name: route.name,
      origin: route.origin,
      destination: route.destination,
      distanceKm: route.distanceKm,
      durationMinutes: route.durationMinutes,
      prices: route.prices,
      coverImage: route.coverImage,
      alternates: route.alternates,
    });
  });

  it.each([
    `/api/v1/routes/${MEASURED_ROUTE_SLUG}?locale=ja`,
    '/api/v1/routes/da-nang-airport-to-nowhere?locale=en',
  ])('answers 404 RESOURCE_NOT_FOUND to %s', (url) => {
    const answer = call('GET', url);

    expect(answer.status).toBe(404);
    expect(json(answer)).toMatchObject({ status: 404, code: 'RESOURCE_NOT_FOUND' });
  });
});

describe('the day trips of the stub api (AC10, NFR7 of PCAR-104)', () => {
  it('lists the measured tour and three more tours from the same city in English', () => {
    const answer = call('GET', '/api/v1/tours?locale=en');

    expect(answer.status).toBe(200);
    expect(answer.headers['Cache-Control']).toBe('no-cache');
    const list = tourListResponseSchema.parse(json(answer));
    expect(list.locale).toBe('en');
    expect(list.localesWithTours).toEqual(['en']);
    expect(list.tours).toHaveLength(4);
    expect(list.tours[0]?.slug).toBe(MEASURED_TOUR_SLUG);
    expect(new Set(list.tours.map((tour) => tour.startPlace.id)).size).toBe(1);
    expect(new Set(list.tours.map((tour) => tour.id)).size).toBe(4);
    expect(new Set(list.tours.map((tour) => tour.slug)).size).toBe(4);
  });

  it('gives the cards of the three other tours the fixtures there already, not a new image each', () => {
    const list = tourListResponseSchema.parse(json(call('GET', '/api/v1/tours?locale=en')));
    const routes = routeListResponseSchema.parse(json(call('GET', '/api/v1/routes?locale=en')));
    const [measured, ...others] = imageKeysOf(list.tours);

    expect(others).toHaveLength(3);
    expect(imageKeysOf(routes.routes)).toEqual(expect.arrayContaining(others));
    expect(imageKeysOf(routes.routes)).not.toContain(measured);
  });

  it('lists no tour in a language with no published tour, as the api does', () => {
    const list = tourListResponseSchema.parse(json(call('GET', '/api/v1/tours?locale=ja')));

    expect(list.locale).toBe('ja');
    expect(list.localesWithTours).toEqual(['en']);
    expect(list.tours).toEqual([]);
  });

  it.each(['/api/v1/tours?locale=xx', '/api/v1/tours', `/api/v1/tours/${MEASURED_TOUR_SLUG}`])(
    'answers 400 VALIDATION_FAILED to %s, with no language of the web',
    (url) => {
      const answer = call('GET', url);

      expect(answer.status).toBe(400);
      expect(json(answer)).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
    },
  );

  it('gives the measured tour with every block: two prices, the lists, an intro, a cover, and an itinerary of the three kinds of row', () => {
    const answer = call('GET', `/api/v1/tours/${MEASURED_TOUR_SLUG}?locale=en`);

    expect(answer.status).toBe(200);
    const { tour } = tourDetailResponseSchema.parse(json(answer));
    expect(tour.slug).toBe(MEASURED_TOUR_SLUG);
    expect(tour.nameEn).toBe(tour.name);
    expect(tour.prices.map((price) => price.vehicleType)).toEqual(['seat-4', 'seat-7']);
    expect(tour.included.length).toBeGreaterThan(0);
    expect(tour.excluded.length).toBeGreaterThan(0);
    expect(tour.intro).not.toBeNull();
    expect(tour.coverImage).not.toBeNull();
    const places = tour.itinerary.flatMap((item) => (item.kind === 'PLACE' ? [item.place] : []));
    expect(places.some((place) => place.image !== null)).toBe(true);
    expect(places.some((place) => place.image === null)).toBe(true);
    expect(tour.itinerary.some((item) => item.kind === 'TEXT')).toBe(true);
  });

  it('gives the measured tour the same summary in the list and on its page', () => {
    const list = tourListResponseSchema.parse(json(call('GET', '/api/v1/tours?locale=en')));
    const { tour } = tourDetailResponseSchema.parse(
      json(call('GET', `/api/v1/tours/${MEASURED_TOUR_SLUG}?locale=en`)),
    );

    expect(tour).toMatchObject(list.tours[0]);
  });

  it.each([
    `/api/v1/tours/${MEASURED_TOUR_SLUG}?locale=ja`,
    '/api/v1/tours/hue-nowhere-tour?locale=en',
  ])('answers 404 RESOURCE_NOT_FOUND to %s', (url) => {
    const answer = call('GET', url);

    expect(answer.status).toBe(404);
    expect(json(answer)).toMatchObject({ status: 404, code: 'RESOURCE_NOT_FOUND' });
  });

  it('serves every image the tours name', () => {
    const list = tourListResponseSchema.parse(json(call('GET', '/api/v1/tours?locale=en')));
    const { tour } = tourDetailResponseSchema.parse(
      json(call('GET', `/api/v1/tours/${MEASURED_TOUR_SLUG}?locale=en`)),
    );
    const placeKeys = tour.itinerary.flatMap((item) =>
      item.kind === 'PLACE' && item.place.image ? [item.place.image.key] : [],
    );

    for (const key of [...imageKeysOf(list.tours), ...placeKeys]) {
      expect(call('GET', `/api/v1/media/${key}.jpg`).status, key).toBe(200);
    }
  });

  it('has no hourly package, as the api answers it', () => {
    const answer = call('GET', '/api/v1/hourly-packages');

    expect(answer.status).toBe(200);
    expect(json(answer)).toEqual({ vndPerUsd: 26_000, packages: [] });
  });
});

describe('the images of the stub api (NFR8)', () => {
  const list = routeListResponseSchema.parse(json(call('GET', '/api/v1/routes?locale=en')));
  const detail = routeDetailResponseSchema.parse(
    json(call('GET', `/api/v1/routes/${MEASURED_ROUTE_SLUG}?locale=en`)),
  );
  const keys = [...new Set(imageKeysOf([...list.routes, detail.route]))];

  it.each(keys)('serves the image %s as a JPEG, cached as the api caches it', (key) => {
    const answer = call('GET', `/api/v1/media/${key}.jpg`);

    expect(answer.status).toBe(200);
    expect(answer.headers).toMatchObject({
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Length': String(answer.body.length),
    });
    expect([...answer.body.subarray(0, 2)]).toEqual(JPEG_START);
  });

  it('gives the cover of the measured route and the images of its three stops, four images in all', () => {
    expect(imageKeysOf([detail.route])).toHaveLength(4);
    expect(new Set(imageKeysOf([detail.route])).size).toBe(4);
  });

  it('answers 404 to a key it does not have', () => {
    const answer = call('GET', '/api/v1/media/0123456789abcdef0123456789abcdef.jpg');

    expect(answer.status).toBe(404);
    expect(answer.headers['Content-Type']).toBe('application/problem+json');
  });
});

describe('the fleet of the stub api (NFR1 of PCAR-154)', () => {
  it('gives two vehicle types all filled in, each with a photo of its own served as a JPEG', () => {
    const answer = call('GET', '/api/v1/vehicle-types?locale=en');

    expect(answer.status).toBe(200);
    expect(answer.headers['Cache-Control']).toBe('no-cache');
    const { vehicleTypes } = vehicleTypeListResponseSchema.parse(json(answer));
    expect(vehicleTypes.map((car) => car.code)).toEqual(['seat-4', 'seat-7']);
    for (const car of vehicleTypes) {
      expect(Object.values(car)).not.toContain(null);
      expect(car.amenities).toHaveLength(5);
      const photo = call('GET', `/api/v1/media/${car.image?.key}.jpg`);
      expect([...photo.body.subarray(0, 2)]).toEqual(JPEG_START);
    }
    expect(new Set(vehicleTypes.map((car) => car.image?.key)).size).toBe(2);
  });

  it('gives the vehicle types in every language, their models in English, as the api does with no other text', () => {
    const { locale, vehicleTypes } = vehicleTypeListResponseSchema.parse(
      json(call('GET', '/api/v1/vehicle-types?locale=ja')),
    );

    expect(locale).toBe('ja');
    expect(vehicleTypes.map((car) => car.model?.locale)).toEqual(['en', 'en']);
  });

  it('gives three made-up drivers, as the web reads them', () => {
    const { locale, drivers } = driverListResponseSchema.parse(
      json(call('GET', '/api/v1/drivers?locale=en')),
    );

    expect(locale).toBe('en');
    expect(drivers.map((driver) => driver.firstName)).toEqual(['Demo An', 'Demo Bình', 'Demo Chi']);
    expect(drivers.map((driver) => driver.photo)).toEqual(
      drivers.map(({ photo }) => ({ key: photo.key, width: 840, height: 1050 })),
    );
    expect(new Set(drivers.map((driver) => driver.photo.key)).size).toBe(3);
  });

  it('gives the photo of each driver in its two sizes, the small one far lighter (NFR3)', () => {
    const { drivers } = driverListResponseSchema.parse(
      json(call('GET', '/api/v1/drivers?locale=en')),
    );

    for (const { photo } of drivers) {
      const small = call('GET', `/api/v1/driver-photos/${photo.key}-small.jpg`);
      const large = call('GET', `/api/v1/driver-photos/${photo.key}-large.jpg`);
      for (const answer of [small, large]) {
        expect(answer.status).toBe(200);
        expect(answer.headers['Content-Type']).toBe('image/jpeg');
        expect(answer.headers['Cache-Control']).toBe('private, max-age=3600');
        expect([...answer.body.subarray(0, 2)]).toEqual(JPEG_START);
      }
      expect(small.body.length).toBeLessThan(large.body.length / 4);
    }
  });

  it.each([
    `${'0'.repeat(32)}-small.jpg`,
    'cafe0000000000000000000000000401-medium.jpg',
    'cafe0000000000000000000000000401.jpg',
  ])('answers 404 to the photo %s, which no driver has', (file) => {
    expect(call('GET', `/api/v1/driver-photos/${file}`).status).toBe(404);
  });

  it.each(['/api/v1/vehicle-types?locale=xx', '/api/v1/vehicle-types', '/api/v1/drivers'])(
    'answers 400 VALIDATION_FAILED to %s, with no language of the web',
    (url) => {
      const answer = call('GET', url);

      expect(answer.status).toBe(400);
      expect(json(answer)).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
    },
  );
});
