/**
 * The solid surface of the glass of the web (AC29, NFR8 of PCAR-8): the class `ld-solid` on `<html>` turns every glass
 * surface of components.css (`ld-glass`, `ld-glass-thick`) into the solid surface colour of the theme. Only the
 * background and the filter change, never a size or a position, so the layout does not shift (CLS 0).
 */

/** The class on `<html>` that components.css reads to make the glass solid. */
export const SOLID_SURFACE_CLASS = 'ld-solid';

/** The settings of a device that asks for a solid page: less transparency, or less motion. */
export const SOLID_SURFACE_QUERY =
  '(prefers-reduced-transparency: reduce), (prefers-reduced-motion: reduce)';

/** A weak device, by NFR8: at most this much memory in GB (`navigator.deviceMemory`, Chromium only)… */
export const WEAK_DEVICE_MAX_MEMORY_GB = 2;

/** …or at most this many logical cores (`navigator.hardwareConcurrency`). */
export const WEAK_DEVICE_MAX_CORES = 2;

/**
 * Puts the solid surface class on `<html>` when the device asks for less transparency or less motion, or when it is a
 * weak device by its memory or its cores. A browser that tells neither, or tells 0, keeps the glass: NFR8 guesses
 * nothing from the user agent and measures no frame rate. A browser with no `backdrop-filter` gets the solid surface
 * from the `@supports` rule of components.css, with no script.
 *
 * It runs as the source of an inline script too (`SOLID_SURFACE_SCRIPT`), so its body refers to nothing outside it but
 * its arguments and the globals of the browser, and holds no comment, which would go into every page.
 */
export function applySolidSurface(
  className: string,
  query: string,
  maxMemory: number,
  maxCores: number,
): void {
  const device = navigator as Navigator & { deviceMemory?: number };
  const memory = device.deviceMemory ?? 0;
  const cores = device.hardwareConcurrency;
  if (
    window.matchMedia(query).matches ||
    (memory > 0 && memory <= maxMemory) ||
    (cores > 0 && cores <= maxCores)
  ) {
    document.documentElement.classList.add(className);
  }
}

/** The arguments of `applySolidSurface` for the web. */
export const SOLID_SURFACE_SCRIPT_ARGUMENTS = [
  SOLID_SURFACE_CLASS,
  SOLID_SURFACE_QUERY,
  WEAK_DEVICE_MAX_MEMORY_GB,
  WEAK_DEVICE_MAX_CORES,
] as const;

/**
 * The source of the inline script that runs `applySolidSurface` before the first frame. The arguments are constants of
 * the web, never input of a request; JSON escapes their quotes, and `<` is escaped so the source cannot close its
 * `<script>` element.
 */
export const SOLID_SURFACE_SCRIPT = `(${applySolidSurface.toString()})(${JSON.stringify(
  SOLID_SURFACE_SCRIPT_ARGUMENTS,
)
  .slice(1, -1)
  .replace(/</g, '\\u003c')})`;
