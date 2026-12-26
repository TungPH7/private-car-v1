import type { Metadata, ResolvingMetadata } from 'next';

import { policyMetadata, PolicyRoute, type PolicyRouteProps } from '../policy-route';

// The page blocks with its layout, which reads the env at request time (ADR-0002): no instant-navigation validation.
export const instant = false;

export function generateMetadata(
  props: PolicyRouteProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  return policyMetadata('cancellation-policy', props, parent);
}

/** The Cancellation policy, `/{locale}/cancellation-policy` (USR-INFO05 of docs/specs/PCAR-152/design.md). */
export default function CancellationPolicyPage({ params }: PolicyRouteProps) {
  return <PolicyRoute page="cancellation-policy" params={params} />;
}
