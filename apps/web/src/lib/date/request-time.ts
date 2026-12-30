import 'server-only';

import { connection } from 'next/server';

/**
 * The moment of the request, in milliseconds. A page reads the clock here, not while it renders: `connection()` waits
 * for the request, so `next build` keeps no moment of its own in the page (ADR-0002).
 */
export async function requestTime(): Promise<number> {
  await connection();
  return Date.now();
}
