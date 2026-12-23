import { type ReactNode } from 'react';

// The ld-* classes of the page of the hourly car hire (Epic PCAR-104, "Menu, CSS và chuỗi của web" of its plan), after
// the three files of the [locale] layout, as the layout of /{locale}/day-trips does: routes.css first, whose price,
// checklist and call to action the page takes, then trips.css, whose classes build on it (ADR-0007).
import '~/styles/routes.css';
import '~/styles/trips.css';

/** The segment of the hourly car hire: it adds its CSS, and nothing to the markup. */
export default function HourlyCarHireLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
