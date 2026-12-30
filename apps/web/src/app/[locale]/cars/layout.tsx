import { type ReactNode } from 'react';

// The ld-* classes of the page of the cars (Epic PCAR-154), after the three files of the [locale] layout: routes.css,
// whose call to action the page takes, info.css, whose breadcrumb it takes, then fleet.css. With inline CSS (ADR-0007)
// no other page carries fleet.css but the one of the drivers (NFR2).
import '~/styles/routes.css';
import '~/styles/info.css';
import '~/styles/fleet.css';

/** The segment of the page of the cars: it adds its CSS, and nothing to the markup. */
export default function CarsLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
