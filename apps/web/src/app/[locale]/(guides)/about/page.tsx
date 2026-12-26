import type { Metadata, ResolvingMetadata } from 'next';

import { AboutPage } from '~/features/info-pages/components/about-page';

import { infoPageMetadata, InfoPageRoute, type InfoPageRouteProps } from '../../info-page-route';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

export function generateMetadata(
  props: InfoPageRouteProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  return infoPageMetadata('about', props, parent);
}

/** About us, `/{locale}/about` (USR-INFO01 of docs/specs/PCAR-152/design.md). */
export default function AboutRoutePage({ params }: InfoPageRouteProps) {
  return (
    <InfoPageRoute page="about" params={params}>
      {(view) => <AboutPage {...view} />}
    </InfoPageRoute>
  );
}
