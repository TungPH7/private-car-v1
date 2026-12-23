import { isTourOrderStale, useAdminTours, useSaveTourOrder } from '@/features/tours/api/tours';
import { useOrderedList } from '@/hooks/use-ordered-list';

// The logic of the tour list (ADM-TRIP01.5–.13): every tour, in the order on screen, saved by PUT /tour-order.
// tour-list.tsx only lays it out.
export function useTourList() {
  const { items: tours, ...list } = useOrderedList({
    query: useAdminTours(),
    save: useSaveTourOrder(),
    isStale: isTourOrderStale,
  });
  return { ...list, tours };
}
