'use client';

import { useLayoutEffect, useRef } from 'react';

import { useServerInsertedHTML } from 'next/navigation';

import { THEME_ATTRIBUTE } from '~/config/theme';

import { applyStoredTheme, THEME_SCRIPT, THEME_SCRIPT_ARGUMENTS } from './theme-script';

/**
 * The theme of the first frame on every document of the web, the 404 page included (AC18, AC19 of PCAR-8).
 *
 * The script of next-themes sits in `<body>`, in the HTML of the layout. Next answers a `notFound()` with an error
 * document instead, `<html id="__next_error__">` with an empty body and none of that HTML, which the browser then
 * renders from the data of the page: without more, its first frames were a blank white canvas, then the page in the
 * light theme on a dark device, until next-themes ran its effect. So:
 *
 * - `useServerInsertedHTML` puts the same theme script into the `<head>` of every response of the layout, the error
 *   document included, as Next inserts there what the components of the failed render registered. It sets `data-mode`
 *   and `color-scheme`, which paints the empty canvas in the mode before any stylesheet has loaded.
 * - A layout effect sets the mode again, before the first paint, when React renders `<html>` itself, as for the error
 *   document: React then takes over `<html>` and drops the attributes the script set. On a page the server rendered,
 *   `data-mode` is there already and the effect does nothing.
 */
export function ThemeFirstFrame(): null {
  // Next calls the callback on every flush of the stream: the script goes out once.
  const scriptSent = useRef(false);

  useServerInsertedHTML(() => {
    if (scriptSent.current) return null;
    scriptSent.current = true;
    // The one other inline script of the web, beside <JsonLd>: its source is built from constants, never from input.
    return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
  });

  useLayoutEffect(() => {
    if (document.documentElement.hasAttribute(THEME_ATTRIBUTE)) return;
    applyStoredTheme(...THEME_SCRIPT_ARGUMENTS);
  }, []);

  return null;
}
