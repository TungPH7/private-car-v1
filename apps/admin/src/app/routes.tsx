import { Navigate, type RouteObject } from 'react-router';

import { RootLayout } from '@/app/layouts/root-layout';
import { NotFoundRoute } from '@/app/routes/not-found/not-found-route';
import { RootRouteError, RouteError } from '@/app/routes/route-error';
import { RouteLoading } from '@/app/routes/route-loading';
import { type PageTitleHandle } from '@/components/shell/use-page-title';
import { paths } from '@/config/paths';
import { ProtectedRoute } from '@/features/auth/components/protected-route';
import { RequireModule } from '@/features/auth/components/require-module';

const NOT_FOUND_HANDLE: PageTitleHandle = { titleKey: 'errors.notFound.title' };
const FAQ_HANDLE: PageTitleHandle = { titleKey: 'nav.faq' };
const ACCESS_DENIED_HANDLE: PageTitleHandle = { titleKey: 'errors.accessDenied.title' };

// Pure-data route table (React Router v7 data router).
//
// - The sign-in page (ADM-AUTH01) stands alone, outside the frame of the admin.
// - The pathless layout route renders the frame (RootLayout) once and shows each child through its <Outlet />, so the
//   frame never remounts on navigation. It paints at once, before the session is checked; ProtectedRoute, inside it,
//   sends a visitor who is not signed in to sign in. Every page of the frame is behind it, Not found included
//   (ADM-ERR01: sign in first).
// - RouteError, inside the frame, keeps the frame around a page that failed; RootRouteError takes what fails outside.
// - Secondary routes use `lazy` so each one lands in its own JS chunk; on the first paint, RouteLoading stands in
//   for one until its chunk is there, inside the frame when the route is in it.
// - `/` has no page of its own: it replaces itself with the Holiday theme page (ADM-SET01). A <Navigate> rather than a
//   loader redirect, so the frame paints at once: a route with a loader and no element blanks the first paint.
// - A page outside the navigation names itself for the top bar of the mobile layout through its `handle`.
export const routes: RouteObject[] = [
  {
    ErrorBoundary: RootRouteError,
    children: [
      {
        path: paths.login.path,
        HydrateFallback: RouteLoading,
        lazy: async () => {
          const { LoginRoute } = await import('@/app/routes/login/login-route');
          return { Component: LoginRoute };
        },
      },
      {
        Component: RootLayout,
        children: [
          {
            ErrorBoundary: RouteError,
            children: [
              {
                Component: ProtectedRoute,
                children: [
                  { index: true, element: <Navigate to={paths.holidayTheme.getHref()} replace /> },
                  {
                    element: <RequireModule module="route" />,
                    children: [
                      {
                        path: paths.routes.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { RouteListRoute } =
                            await import('@/app/routes/routes/route-list-route');
                          return { Component: RouteListRoute };
                        },
                      },
                      {
                        // One route for /routes/new and /routes/:routeId, so the form stays mounted when a new route,
                        // once saved, moves to its own URL.
                        path: paths.route.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { RouteEditRoute } =
                            await import('@/app/routes/routes/route-edit-route');
                          return { Component: RouteEditRoute };
                        },
                      },
                    ],
                  },
                  {
                    element: <RequireModule module="place" />,
                    children: [
                      {
                        path: paths.places.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { PlaceListRoute } =
                            await import('@/app/routes/places/place-list-route');
                          return { Component: PlaceListRoute };
                        },
                      },
                      {
                        // One route for /places/new and /places/:placeId, so the form stays mounted when a new place,
                        // once saved, moves to its own URL.
                        path: paths.place.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { PlaceEditRoute } =
                            await import('@/app/routes/places/place-edit-route');
                          return { Component: PlaceEditRoute };
                        },
                      },
                    ],
                  },
                  {
                    element: <RequireModule module="tour" />,
                    children: [
                      {
                        path: paths.dayTrips.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { TourListRoute } =
                            await import('@/app/routes/day-trips/tour-list-route');
                          return { Component: TourListRoute };
                        },
                      },
                      {
                        // One route for /day-trips/new and /day-trips/:tourId, so the page stays mounted when a new
                        // tour, once saved, moves to its own URL.
                        path: paths.dayTrip.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { TourEditRoute } =
                            await import('@/app/routes/day-trips/tour-edit-route');
                          return { Component: TourEditRoute };
                        },
                      },
                    ],
                  },
                  {
                    element: <RequireModule module="hourly-hire" />,
                    children: [
                      {
                        path: paths.hourlyCarHire.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { HourlyPackagesRoute } =
                            await import('@/app/routes/hourly-car-hire/hourly-packages-route');
                          return { Component: HourlyPackagesRoute };
                        },
                      },
                    ],
                  },
                  {
                    element: <RequireModule module="fleet" />,
                    children: [
                      {
                        path: paths.fleet.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { VehicleTypeListRoute } =
                            await import('@/app/routes/fleet/vehicle-type-list-route');
                          return { Component: VehicleTypeListRoute };
                        },
                      },
                      {
                        // The two vehicle types alone; any other code is Not found.
                        path: paths.fleetCar.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { VehicleTypeEditRoute } =
                            await import('@/app/routes/fleet/vehicle-type-edit-route');
                          return { Component: VehicleTypeEditRoute };
                        },
                      },
                      {
                        path: paths.fleetDrivers.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { DriverListRoute } =
                            await import('@/app/routes/fleet/driver-list-route');
                          return { Component: DriverListRoute };
                        },
                      },
                      {
                        // /fleet/drivers/new is the form of a new driver.
                        path: paths.fleetDriver.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { DriverEditRoute } =
                            await import('@/app/routes/fleet/driver-edit-route');
                          return { Component: DriverEditRoute };
                        },
                      },
                    ],
                  },
                  {
                    element: <RequireModule module="info-page" />,
                    children: [
                      {
                        path: paths.infoPages.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { InfoPageListRoute } =
                            await import('@/app/routes/info-pages/info-page-list-route');
                          return { Component: InfoPageListRoute };
                        },
                      },
                      {
                        // A tab of the Information pages, whose name the navigation gives: this one names itself.
                        path: paths.faq.path,
                        handle: FAQ_HANDLE,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { FaqRoute } = await import('@/app/routes/info-pages/faq-route');
                          return { Component: FaqRoute };
                        },
                      },
                      {
                        // The five pages alone; any other id is Not found.
                        path: paths.infoPage.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { InfoPageEditRoute } =
                            await import('@/app/routes/info-pages/info-page-edit-route');
                          return { Component: InfoPageEditRoute };
                        },
                      },
                    ],
                  },
                  {
                    path: paths.holidayTheme.path,
                    HydrateFallback: RouteLoading,
                    lazy: async () => {
                      const { HolidayThemeRoute } =
                        await import('@/app/routes/settings/holiday-theme-route');
                      return { Component: HolidayThemeRoute };
                    },
                  },
                  {
                    element: <RequireModule module="exchange-rate" />,
                    children: [
                      {
                        path: paths.exchangeRate.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { ExchangeRateRoute } =
                            await import('@/app/routes/settings/exchange-rate-route');
                          return { Component: ExchangeRateRoute };
                        },
                      },
                    ],
                  },
                  {
                    element: <RequireModule module="site-settings" />,
                    children: [
                      {
                        path: paths.brand.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { BrandRoute } = await import('@/app/routes/settings/brand-route');
                          return { Component: BrandRoute };
                        },
                      },
                      {
                        path: paths.contactChannels.path,
                        HydrateFallback: RouteLoading,
                        lazy: async () => {
                          const { ContactChannelsRoute } =
                            await import('@/app/routes/settings/contact-channels-route');
                          return { Component: ContactChannelsRoute };
                        },
                      },
                    ],
                  },
                  {
                    path: paths.accessDenied.path,
                    handle: ACCESS_DENIED_HANDLE,
                    HydrateFallback: RouteLoading,
                    lazy: async () => {
                      const { AccessDeniedRoute } =
                        await import('@/app/routes/access-denied/access-denied-route');
                      return { Component: AccessDeniedRoute };
                    },
                  },
                  { path: paths.notFound.path, handle: NOT_FOUND_HANDLE, Component: NotFoundRoute },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
