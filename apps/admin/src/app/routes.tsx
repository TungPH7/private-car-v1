import { Navigate, type RouteObject } from 'react-router';

import { RootLayout } from '@/app/layouts/root-layout';
import { NotFoundRoute } from '@/app/routes/not-found/not-found-route';
import { RouteError } from '@/app/routes/route-error';
import { paths } from '@/config/paths';
import { ProtectedRoute } from '@/features/auth/components/protected-route';

// Pure-data route table (React Router v7 data router).
//
// - The pathless layout route renders the app shell (RootLayout) once and shows
//   each child through its <Outlet />, so the shell never remounts on navigation.
// - Secondary routes use `lazy` so each one lands in its own JS chunk. Auth guards
//   are eager (small) and compose as nested pathless layout routes:
//   ProtectedRoute (auth) → page.
// - `/` has no page of its own: it replaces itself with the Holiday theme page
//   (ADM-SET01). A <Navigate> rather than a loader redirect, so the shell paints at
//   once: a route with a loader and no element blanks the first paint.
export const routes: RouteObject[] = [
  {
    Component: RootLayout,
    ErrorBoundary: RouteError,
    children: [
      { index: true, element: <Navigate to={paths.holidayTheme.getHref()} replace /> },
      // --- Public auth routes ---
      {
        path: paths.login.path,
        lazy: async () => {
          const { LoginRoute } = await import('@/app/routes/login/login-route');
          return { Component: LoginRoute };
        },
      },
      {
        path: paths.accessDenied.path,
        lazy: async () => {
          const { AccessDeniedRoute } =
            await import('@/app/routes/access-denied/access-denied-route');
          return { Component: AccessDeniedRoute };
        },
      },
      // --- Protected routes (authentication required) ---
      {
        Component: ProtectedRoute,
        children: [
          {
            path: paths.holidayTheme.path,
            lazy: async () => {
              const { HolidayThemeRoute } =
                await import('@/app/routes/settings/holiday-theme-route');
              return { Component: HolidayThemeRoute };
            },
          },
        ],
      },
      { path: paths.notFound.path, Component: NotFoundRoute },
    ],
  },
];
