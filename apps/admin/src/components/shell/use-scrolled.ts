import { useSyncExternalStore } from 'react';

/**
 * How far the page scrolls before the top bar counts it as scrolled (ADM-SET01.22): past 8px, so the bounce of an
 * iPhone at the top of a page does not flash the glass of the bar.
 */
export const SCROLLED_PAST_PX = 8;

function subscribe(onChange: () => void): () => void {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
}

function isScrolled(): boolean {
  return window.scrollY > SCROLLED_PAST_PX;
}

/** The admin renders in the browser only; on a server there is no scroll. */
function isScrolledOnServer(): boolean {
  return false;
}

/**
 * Whether the window has scrolled past {@link SCROLLED_PAST_PX}. The snapshot is a boolean, so a component re-renders
 * only when it crosses the line, not on every scroll event.
 */
export function useScrolled(): boolean {
  return useSyncExternalStore(subscribe, isScrolled, isScrolledOnServer);
}
