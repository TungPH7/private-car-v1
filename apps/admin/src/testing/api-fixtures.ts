// Responses of the Java API (`apps/api`, PCAR-4) for unit tests, in the exact shape it sends.

export const ADMIN_ID = '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead10';

/** `GET /v1/users/me` of an ADMIN: the product permissions of V20, with method and path. */
export const ADMIN_PROFILE = {
  id: ADMIN_ID,
  email: 'admin@example.com',
  name: 'Admin',
  phoneNumber: null,
  avatar: null,
  role: {
    name: 'ADMIN',
    permissions: [
      { name: 'product:create', module: 'product', method: 'POST', path: '/api/products' },
      { name: 'product:delete', module: 'product', method: 'DELETE', path: '/api/products/{id}' },
      { name: 'product:update', module: 'product', method: 'PUT', path: '/api/products/{id}' },
    ],
  },
};

/** `GET /v1/users/me` of a CUSTOMER: no permission. */
export const CUSTOMER_PROFILE = {
  ...ADMIN_PROFILE,
  id: '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead11',
  email: 'customer@example.com',
  name: 'Customer',
  role: { name: 'CUSTOMER', permissions: [] },
};

/** `POST /v1/auth/tokens` on success. */
export function apiTokenPair(accessToken = 'a.b.c', refreshToken = 'refresh-1') {
  return { accessToken, refreshToken, tokenType: 'Bearer', expiresIn: 900 };
}

/** `GET /api/v1/site-settings` (API Contract "Cài đặt site" of the plan of PCAR-8): public, no token. */
export const SITE_SETTINGS = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { whatsapp: '15555550100', line: 'lanterndrivers.test' },
  updatedAt: '2026-12-05T03:42:00Z',
};

/** `GET /api/v1/holiday-themes` (API Contract "Theme dịp lễ"): the catalog by position, Default in use. */
export const HOLIDAY_THEMES = [
  { code: 'default', group: 'YEAR_ROUND', position: 1, active: true },
  { code: 'christmas', group: 'HOLIDAY', position: 2, active: false },
];

/** `PUT /api/v1/site-settings/holiday-theme` on success, for the code of the body. */
export function holidayThemeSelection(code: string, changedAt = '2026-12-08T03:42:00Z') {
  return { code, changedAt };
}
