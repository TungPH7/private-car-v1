import { type ReactNode } from 'react';

// The ld-* classes of the page of the drivers (Epic PCAR-154), after the three files of the [locale] layout, as on the
// page of the cars: the call to action of routes.css, the breadcrumb of info.css, and the quote of fleet.css.
import '~/styles/routes.css';
import '~/styles/info.css';
import '~/styles/fleet.css';

/** The segment of the page of the drivers: it adds its CSS, and nothing to the markup. */
export default function DriversLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
