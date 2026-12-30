// Endpoints of the Java API (`apps/api`, PCAR-4, docs/adr/0001-api-authentication.md), relative to
// `env.apiUrl` (`/api`, which the dev server and the Caddy of the container proxy to the API). Every
// path starts with the version of the API, `/v1/` (docs/adr/0006-api-version-in-url.md, and the API
// Contract "Đường dẫn của đăng nhập và tài khoản" of docs/specs/PCAR-8/plan.md). One place, so no
// module spells a path twice.
export const API_ENDPOINTS = {
  /** POST: a token pair, by the password grant (sign in) or the refresh_token grant. */
  tokens: '/v1/auth/tokens',
  /** POST: revokes a refresh token (sign out) → 204. */
  revocations: '/v1/auth/revocations',
  /** GET: the account of the access token, with its role and permissions. */
  me: '/v1/users/me',
  /** GET: the public settings of the site, such as the brand name (API Contract "Cài đặt site"). */
  siteSettings: '/v1/site-settings',
  /** GET: the catalog of holiday themes, by position, the one in use marked active (API Contract "Theme dịp lễ"). */
  holidayThemes: '/v1/holiday-themes',
  /** PUT: changes the holiday theme in use; needs the permission holiday-theme:update. */
  holidayThemeSelection: '/v1/site-settings/holiday-theme',
  /**
   * GET: every route, hidden ones included, by position; POST: adds a route → 201. Needs route:manage (API Contract
   * "Tuyến của admin").
   */
  adminRoutes: '/v1/admin/routes',
  /** PUT: the order of every route on the web → 204; needs route:manage. */
  routeOrder: '/v1/admin/route-order',
  /**
   * GET: every tour, hidden ones included, by position; POST: adds a tour → 201. Needs tour:manage (API Contract
   * "Tour của admin").
   */
  adminTours: '/v1/admin/tours',
  /** PUT: the order of every tour on the web → 204; needs tour:manage. */
  tourOrder: '/v1/admin/tour-order',
  /**
   * GET: every hourly package in the order of the web, with the version of the list; PUT: saves the whole list. Needs
   * hourly-hire:manage (API Contract "Gói thuê theo giờ của admin").
   */
  adminHourlyPackages: '/v1/admin/hourly-packages',
  /** GET: every place, unpaged; POST: adds a place → 201. Needs place:manage (API Contract "Địa điểm của admin"). */
  adminPlaces: '/v1/admin/places',
  /** POST: uploads an image as multipart/form-data → 201; needs image:upload (API Contract "Ảnh"). */
  adminImages: '/v1/admin/images',
  /** GET, PUT: the USD exchange rate of the web; needs exchange-rate:manage (API Contract "Tỷ giá"). */
  adminExchangeRate: '/v1/admin/exchange-rate',
  /**
   * GET: the five information pages with their languages and their last save, and the number of questions of the FAQ.
   * Needs info-page:manage (API Contract "Trang thông tin của admin").
   */
  adminInfoPages: '/v1/admin/info-pages',
  /**
   * GET: every question of the FAQ, hidden ones included, by group then place; POST: adds a question → 201. Needs
   * info-page:manage (API Contract "FAQ của admin").
   */
  adminFaqItems: '/v1/admin/faq-items',
  /** PUT: the order and the switches of every question → 204; needs info-page:manage. */
  adminFaqList: '/v1/admin/faq-list',
  /**
   * GET, PUT: the brand name and the contact email of the web, with a version of their own. Needs site-settings:manage
   * (API Contract "Thương hiệu của admin").
   */
  adminBrand: '/v1/admin/brand',
  /**
   * GET: the contact channels, those that are off too, the QR code of WeChat, the opening messages, the address and the
   * hours; PUT: saves the whole form, with the version it read. Needs site-settings:manage (API Contract "Kênh liên hệ
   * của admin").
   */
  adminContactSettings: '/v1/admin/contact-settings',
  /** GET: the vehicle types, in the order of the web. Needs fleet:manage (API Contract "Loại xe của admin"). */
  adminVehicleTypes: '/v1/admin/vehicle-types',
  /**
   * GET: every driver, hidden ones included, in the order of the web; POST: adds a driver at the end → 201. Needs
   * fleet:manage (API Contract "Tài xế của admin").
   */
  adminDrivers: '/v1/admin/drivers',
  /** POST: uploads the portrait of a driver as multipart/form-data → 201; needs fleet:manage (API Contract "Ảnh chân dung"). */
  adminDriverPhotos: '/v1/admin/driver-photos',
} as const;

/** GET: one route of the admin, its 6 translations included; PUT: saves it, with the version the form read. Needs route:manage. */
export function adminRoutePath(routeId: string): string {
  return `${API_ENDPOINTS.adminRoutes}/${encodeURIComponent(routeId)}`;
}

/** GET: one tour of the admin, its itinerary and its 6 translations included; PUT: saves it, with the version the form read. Needs tour:manage. */
export function adminTourPath(tourId: string): string {
  return `${API_ENDPOINTS.adminTours}/${encodeURIComponent(tourId)}`;
}

/** GET: one place of the admin; PUT: saves it, with the version the form read; DELETE: deletes it. Needs place:manage. */
export function adminPlacePath(placeId: string): string {
  return `${API_ENDPOINTS.adminPlaces}/${encodeURIComponent(placeId)}`;
}

/** GET: one information page with its texts in the 6 languages; PUT: saves it, with the version the form read. Needs info-page:manage. */
export function adminInfoPagePath(page: string): string {
  return `${API_ENDPOINTS.adminInfoPages}/${encodeURIComponent(page)}`;
}

/** PUT: saves one question of the FAQ, with the version the dialog read; DELETE: deletes it. Needs info-page:manage. */
export function adminFaqItemPath(itemId: string): string {
  return `${API_ENDPOINTS.adminFaqItems}/${encodeURIComponent(itemId)}`;
}

/** GET: one vehicle type, by its code; PUT: saves it, with the version the form read. Needs fleet:manage. */
export function adminVehicleTypePath(code: string): string {
  return `${API_ENDPOINTS.adminVehicleTypes}/${encodeURIComponent(code)}`;
}

/** GET: one driver; PUT: saves it, with the version the form read. Needs fleet:manage. */
export function adminDriverPath(driverId: string): string {
  return `${API_ENDPOINTS.adminDrivers}/${encodeURIComponent(driverId)}`;
}

/** GET: the small portrait of a key, a square JPEG, that of a hidden driver too; never cached. Needs fleet:manage. */
export function adminDriverPhotoPath(key: string): string {
  return `${API_ENDPOINTS.adminDriverPhotos}/${encodeURIComponent(key)}-small.jpg`;
}

/** The `grantType` values of `POST /v1/auth/tokens`. */
export const GRANT_TYPE = {
  password: 'password',
  refreshToken: 'refresh_token',
} as const;

/**
 * The header that carries the access token. On Development and Staging the Caddy of the VPS asks
 * for basic auth on every host, so the browser already uses `Authorization` for it; the API reads
 * the token from this header when `Authorization` carries no Bearer (AccessTokenResolver).
 */
export const ACCESS_TOKEN_HEADER = 'X-Access-Token';

/** GET, public: an image of the web by its key, the normalized JPEG (API Contract "Ảnh" of docs/specs/PCAR-52/plan.md). */
export function mediaPath(key: string): string {
  return `/v1/media/${key}.jpg`;
}
