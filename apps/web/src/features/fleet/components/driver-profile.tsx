import { useId } from 'react';

import { GlobeIcon, PinIcon, SteeringWheelIcon } from '~/components/icon';
import { DriverPhoto } from '~/features/fleet/components/driver-photo';
import { useDriverProfile } from '~/features/fleet/components/use-driver-profile';
import { driverAnchor } from '~/features/fleet/model/driver-anchor';
import { type Driver } from '~/lib/fleet/driver-schema';

export interface DriverProfileProps {
  readonly driver: Driver;
  /** The moment of the request, for the years of driving. */
  readonly now: number;
  /** The first profile of the page: its photo loads first (NFR3). */
  readonly priority?: boolean;
}

/**
 * The profile of one driver (USR-FLT02.3–.7 of docs/specs/PCAR-154/design.md; AC6, AC7): the photo, the first name, the
 * languages, the years of driving, the home, the highlight and the introduction, plain text whose line breaks stay. The
 * round photos of the page lead to its id. From 900px the photo and the text stand side by side, and change sides from
 * one profile to the next. A server component.
 */
export function DriverProfile({ driver, now, priority = false }: DriverProfileProps) {
  const titleId = useId();
  const text = useDriverProfile(driver, now);

  return (
    <section id={driverAnchor(driver.id)} className="ld-driver" aria-labelledby={titleId}>
      {/* USR-FLT02.3 */}
      <DriverPhoto
        photo={driver.photo}
        size="large"
        alt={driver.firstName}
        className="ld-driver__photo"
        priority={priority}
      />
      <div className="ld-driver__body">
        {/* USR-FLT02.4 */}
        <h2 id={titleId} className="ld-driver__name">
          {driver.firstName}
        </h2>
        <ul className="ld-driver__languages" aria-label={text.speaks}>
          {text.languages.map(({ code, name, lang }) => (
            <li key={code} className="ld-chip" lang={lang}>
              <GlobeIcon />
              {name}
            </li>
          ))}
        </ul>
        {/* USR-FLT02.5 */}
        <ul className="ld-driver__facts">
          <li className="ld-driver__fact">
            <SteeringWheelIcon />
            <span>{text.years}</span>
          </li>
          <li className="ld-driver__fact">
            <PinIcon />
            <span>{text.lives}</span>
          </li>
        </ul>
        {/* USR-FLT02.6 */}
        <blockquote className="ld-quote ld-driver__quote" lang={text.highlight.lang}>
          {text.highlight.text}
        </blockquote>
        {/* USR-FLT02.7 */}
        <p className="ld-driver__intro" lang={text.introduction.lang}>
          {text.introduction.text}
        </p>
      </div>
    </section>
  );
}
