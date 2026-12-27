import { type ReactNode } from 'react';

// The ld-* classes of the Contact page (Epic PCAR-152), after the three files of the [locale] layout: routes.css, whose
// call to action the page takes, then info.css. The other information pages do not carry routes.css (ADR-0007).
import '~/styles/routes.css';
import '~/styles/info.css';

/** The segment of the Contact page: it adds its CSS, and nothing to the markup. */
export default function ContactLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
