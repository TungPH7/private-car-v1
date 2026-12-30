/**
 * Centralised, typed route paths — the single source of truth for URLs.
 *
 * Why: avoid magic path strings scattered across the app. Components build links
 * via `paths.*.getHref()`, so a URL change happens in exactly one place and
 * TypeScript checks the params each link must pass.
 *
 * - `path`    — the pattern handed to React Router (may contain `:params`).
 * - `getHref` — builds a concrete URL for navigation/links (params are typed).
 */
export const paths = {
  /** The root of the admin, which sends the user on to the Holiday theme page. */
  home: {
    path: '/',
    getHref: () => '/',
  },
  /** The Routes page (ADM-ROUT01): every route, its prices and its order on the web. */
  routes: {
    path: '/routes',
    getHref: () => '/routes',
  },
  /** The form of one route (ADM-ROUT02); `new` as the id is the empty form of a new route. */
  route: {
    path: '/routes/:routeId',
    newId: 'new',
    getHref: (routeId: string) => `/routes/${encodeURIComponent(routeId)}`,
  },
  /** The Places page (ADM-ROUT03): every place, with its airport mark and the number of routes and tours using it. */
  places: {
    path: '/places',
    getHref: () => '/places',
  },
  /** The form of one place (ADM-ROUT04); `new` as the id is the empty form of a new place. */
  place: {
    path: '/places/:placeId',
    newId: 'new',
    getHref: (placeId: string) => `/places/${encodeURIComponent(placeId)}`,
  },
  /** The Day trips page (ADM-TRIP01): every tour, its prices and its order on the web. */
  dayTrips: {
    path: '/day-trips',
    getHref: () => '/day-trips',
  },
  /** The form of one tour (ADM-TRIP02); `new` as the id is the empty form of a new tour. */
  dayTrip: {
    path: '/day-trips/:tourId',
    newId: 'new',
    getHref: (tourId: string) => `/day-trips/${encodeURIComponent(tourId)}`,
  },
  /** The Hourly car hire page (ADM-TRIP03): every package of the hourly car hire, saved together. */
  hourlyCarHire: {
    path: '/hourly-car-hire',
    getHref: () => '/hourly-car-hire',
  },
  /** The Fleet page (ADM-FLT01): the two vehicle types of the web, on the first of its tabs. */
  fleet: {
    path: '/fleet',
    getHref: () => '/fleet',
  },
  /** The form of one vehicle type (ADM-FLT02), by its code. */
  fleetCar: {
    path: '/fleet/cars/:vehicleType',
    getHref: (code: string) => `/fleet/cars/${encodeURIComponent(code)}`,
  },
  /** The drivers of the web (ADM-FLT03), the second tab of the Fleet page. */
  fleetDrivers: {
    path: '/fleet/drivers',
    getHref: () => '/fleet/drivers',
  },
  /** The form of one driver (ADM-FLT04); `new` as the id is the empty form of a new driver. */
  fleetDriver: {
    path: '/fleet/drivers/:driverId',
    newId: 'new',
    getHref: (driverId: string) => `/fleet/drivers/${encodeURIComponent(driverId)}`,
  },
  /** The Information pages page (ADM-INFO01): the five pages of the web the owner writes. */
  infoPages: {
    path: '/pages',
    getHref: () => '/pages',
  },
  /** The form of one information page (ADM-INFO02), by its code, which is also its path on the web. */
  infoPage: {
    path: '/pages/:pageId',
    getHref: (page: string) => `/pages/${encodeURIComponent(page)}`,
  },
  /** The questions of the FAQ (ADM-INFO03), the second tab of the Information pages page. */
  faq: {
    path: '/pages/faq',
    getHref: () => '/pages/faq',
  },
  holidayTheme: {
    path: '/settings/holiday-theme',
    getHref: () => '/settings/holiday-theme',
  },
  /** The Exchange rate page (ADM-SET02): the USD exchange rate of the web. */
  exchangeRate: {
    path: '/settings/exchange-rate',
    getHref: () => '/settings/exchange-rate',
  },
  /** The Brand page (ADM-SET04): the brand name and the contact email of the web. */
  brand: {
    path: '/settings/brand',
    getHref: () => '/settings/brand',
  },
  /** The contact channels of the web (ADM-SET03). */
  contactChannels: {
    path: '/settings/contact-channels',
    getHref: () => '/settings/contact-channels',
  },
  login: {
    path: '/login',
    getHref: () => '/login',
  },
  accessDenied: {
    path: '/access-denied',
    getHref: () => '/access-denied',
  },
  /** Catch-all (404). Must stay last in the route table. */
  notFound: {
    path: '*',
    getHref: () => '/404',
  },
} as const;
