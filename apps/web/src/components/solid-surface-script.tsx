'use client';

import { useLayoutEffect, useRef } from 'react';

import { useServerInsertedHTML } from 'next/navigation';

import {
  applySolidSurface,
  SOLID_SURFACE_CLASS,
  SOLID_SURFACE_SCRIPT,
  SOLID_SURFACE_SCRIPT_ARGUMENTS,
} from './solid-surface';

/**
 * The solid surface of the glass from the first frame, on every document of the web, the 404 page included (AC29, NFR8
 * of PCAR-8), the way `ThemeFirstFrame` sets the theme:
 *
 * - `useServerInsertedHTML` puts the inline script of `solid-surface.ts` into the `<head>` of every response of the
 *   layout, the error document of a `notFound()` included, so `ld-solid` is on `<html>` before the first paint and the
 *   glass never shows for a frame on a device that asks for a solid page. It fits the CSP of the web
 *   (`script-src 'self' 'unsafe-inline'`), with no nonce.
 * - A layout effect runs the same check before the first paint when React renders `<html>` itself, as for the error
 *   document, where React takes over `<html>` and drops the class the script set. On a page the server rendered, the
 *   class is there already, or the device keeps its glass, and adding it again changes nothing.
 */
export function SolidSurfaceScript(): null {
  // Next calls the callback on every flush of the stream: the script goes out once.
  const scriptSent = useRef(false);

  useServerInsertedHTML(() => {
    if (scriptSent.current) return null;
    scriptSent.current = true;
    // An inline script beside the theme script and <JsonLd>: its source is built from constants, never from input.
    return <script dangerouslySetInnerHTML={{ __html: SOLID_SURFACE_SCRIPT }} />;
  });

  useLayoutEffect(() => {
    if (document.documentElement.classList.contains(SOLID_SURFACE_CLASS)) return;
    applySolidSurface(...SOLID_SURFACE_SCRIPT_ARGUMENTS);
  }, []);

  return null;
}
