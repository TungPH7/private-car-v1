import type { MessagePlace } from '~/features/message-bar/model/match-airport';
// A type import: the schema file runs Zod, which the client never bundles (client-modules-without-zod.test.ts).
import type { RouteSummary } from '~/lib/routes/route-schema';

/**
 * The suggestions of the fields From and To (USR-HOME01.23, AC4 of PCAR-52): the names of the places that are the
 * origin or the destination of a visible route of the language, in that language, each once, in the order of the
 * routes. No stop and no other place (Q1 of the SPEC). The guest may still type a place that is not in the list. Each
 * keeps its English name and whether it is an airport, and nothing else, for the message (AC2, AC5): the English
 * summary line and the flight number.
 */
export function placeSuggestions(routes: readonly RouteSummary[]): MessagePlace[] {
  const places = new Map<string, MessagePlace>();
  for (const { name, nameEn, isAirport } of routes.flatMap((route) => [
    route.origin,
    route.destination,
  ])) {
    // The list shows names only, so a second place of the same name is left out.
    if (!places.has(name)) places.set(name, { name, nameEn, isAirport });
  }
  return [...places.values()];
}
