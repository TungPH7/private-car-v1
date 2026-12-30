import { Zalando_Sans } from 'next/font/google';

// Font of every page of the "Lantern Drivers Web" design system (NFR4 and the Font decision of
// docs/specs/PCAR-8/plan.md). next/font downloads the files at build time and serves them from this origin, so the
// browser never calls Google and the CSP keeps `font-src 'self'`. The font exposes a CSS variable that the font stacks
// of src/styles/tokens.css read; its class goes on <html>.
//
// No font of Korean, Japanese or Chinese here, nor in any other module (AC16, NFR4): next/font puts the CSS of every
// font a module declares into the CSS of each page that imports the module, and the CSS of a Noto font is about 60 KB
// compressed. The pages in those languages draw them with the fonts of the device, named in src/styles/tokens.css.

// Zalando Sans, variable: one file per subset holds every weight the design uses (400 to 800). Only the latin file is
// preloaded; latin-ext and vietnamese load through their unicode-range when a page needs them.
//
// `display: 'optional'`, not `swap` (PCAR-198): a file that is not there for the first paint waits in the cache for the
// next page, and this page stays in the fallback font, so no text moves whenever the font comes (CLS 0 of NFR4). A
// fallback with the metrics of Zalando Sans cannot promise that alone: its letters are not as wide one by one, so the
// title of /en took 2 lines in one font and 3 in the other at 412px, and a device without Arial has no such fallback.
//
// Next has no metrics of Zalando Sans to build a metric-matched fallback, so `adjustFontFallback` is off and
// src/styles/base.css declares 'Zalando Sans Fallback' itself, which the font stacks of tokens.css name right after
// Zalando Sans: a page drawn in it looks close to one drawn in Zalando Sans. The empty `fallback` keeps the variable to
// 'Zalando Sans' alone, and stops Turbopack from looking the font up in the metrics of Next, which it does even with
// `adjustFontFallback` off and which ends in the build warning "Failed to find font override values".
export const zalandoSans = Zalando_Sans({
  subsets: ['latin'],
  display: 'optional',
  adjustFontFallback: false,
  fallback: [],
  variable: '--font-zalando-sans',
});
