import { type ReactNode } from 'react';

// The ld-* classes of the information pages (Epic PCAR-152), after the three files of the [locale] layout: no other page
// carries them (ADR-0007).
import '~/styles/info.css';

/** The segment of the FAQ: it adds its CSS, and nothing to the markup. */
export default function FaqLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
