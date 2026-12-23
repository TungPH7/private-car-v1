import { isRouteOrderStale, useAdminRoutes, useSaveRouteOrder } from '@/features/routes/api/routes';
import { useOrderedList } from '@/hooks/use-ordered-list';

// The logic of the route list (ADM-ROUT01.5–.13): every route, in the order on screen, saved by PUT /route-order.
// route-list.tsx only lays it out.
export function useRouteList() {
  const { items: routes, ...list } = useOrderedList({
    query: useAdminRoutes(),
    save: useSaveRouteOrder(),
    isStale: isRouteOrderStale,
  });
  return { ...list, routes };
}
