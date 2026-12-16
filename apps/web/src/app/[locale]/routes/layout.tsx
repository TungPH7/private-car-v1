import { type ReactNode } from 'react';

// The ld-* classes of the route list and the route pages (Epic PCAR-52, "CSS của web" of its plan), after the three
// files of the [locale] layout. With inline CSS (ADR-0007), only the pages under /{locale}/routes carry them: the home
// page, a page CI measures, does not (NFR4 of PCAR-8).
import '~/styles/routes.css';

/** The segment of the route list and the route pages: it adds their CSS, and nothing to the markup. */
export default function RoutesLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
