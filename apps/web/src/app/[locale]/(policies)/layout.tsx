import { type ReactNode } from 'react';

// The ld-* classes of the information pages (Epic PCAR-152), after the three files of the [locale] layout: no other page
// carries them (ADR-0007).
import '~/styles/info.css';

/** The group of the three policies: it adds their CSS, and nothing to the markup or to their URLs. */
export default function PoliciesLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
