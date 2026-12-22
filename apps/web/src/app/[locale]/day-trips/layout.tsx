import { type ReactNode } from 'react';

// The ld-* classes of the list of day trips and the tour pages (Epic PCAR-104, "Menu, CSS và chuỗi của web" of its
// plan), after the three files of the [locale] layout: routes.css first, as the cards and the call to action are those
// of the route list, then trips.css, whose classes build on it. With inline CSS (ADR-0007), only the pages under
// /{locale}/day-trips carry them: the home page and the route pages do not.
import '~/styles/routes.css';
import '~/styles/trips.css';

/** The segment of the list of day trips and the tour pages: it adds their CSS, and nothing to the markup. */
export default function DayTripsLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
