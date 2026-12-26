import { type ReactNode } from 'react';

// The ld-* classes of About us and How booking works, after the three files of the [locale] layout: routes.css first,
// whose steps and call to action they show, then those of the information pages (Epic PCAR-152). With inline CSS
// (ADR-0007), the other information pages do not carry routes.css.
import '~/styles/routes.css';
import '~/styles/info.css';

/** The group of About us and How booking works: it adds their CSS, and nothing to the markup or to their URLs. */
export default function GuidesLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
