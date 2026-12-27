import type { Metadata, ResolvingMetadata } from 'next';

import { HowBookingPage } from '~/features/info-pages/components/how-booking-page';

import { infoPageMetadata, InfoPageRoute, type InfoPageRouteProps } from '../../info-page-route';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

export function generateMetadata(
  props: InfoPageRouteProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  return infoPageMetadata('how-booking-works', props, parent);
}

/** How booking works, `/{locale}/how-booking-works` (USR-INFO03 of docs/specs/PCAR-152/design.md). */
export default function HowBookingRoutePage({ params }: InfoPageRouteProps) {
  return (
    <InfoPageRoute page="how-booking-works" params={params} fullWidth>
      {(view) => <HowBookingPage {...view} />}
    </InfoPageRoute>
  );
}
