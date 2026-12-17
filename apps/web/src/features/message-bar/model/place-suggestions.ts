// A type import: the schema file runs Zod, which the client never bundles (client-modules-without-zod.test.ts).
import type { RouteSummary } from '~/lib/routes/route-schema';

/**
 * The suggestions of the fields From and To (USR-HOME01.23, AC4 of PCAR-52): the names of the places that are the
 * origin or the destination of a visible route of the language, in that language, each once, in the order of the
 * routes. No stop and no other place (Q1 of the SPEC). The guest may still type a place that is not in the list.
 */
export function placeSuggestions(routes: readonly RouteSummary[]): string[] {
  const names = new Set<string>();
  for (const route of routes) {
    names.add(route.origin.name);
    names.add(route.destination.name);
  }
  return [...names];
}
