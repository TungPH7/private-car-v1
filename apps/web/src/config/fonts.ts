import { Zalando_Sans } from 'next/font/google';

// Font of every page of the "Lantern Drivers Web" design system (NFR4 and the Font decision of
// docs/specs/PCAR-8/plan.md). next/font downloads the files at build time and serves them from this origin, so the
// browser never calls Google and the CSP keeps `font-src 'self'`. The font exposes a CSS variable that the font stacks
// of src/styles/tokens.css read; its class goes on <html>.
//
// The fonts of Korean, Japanese and Chinese are in fonts-cjk.ts, not here: next/font puts the CSS of every font a
// module declares into the CSS of each page that imports the module, and the CSS of the Noto fonts is about 60 KB
// compressed per font.

// Zalando Sans, variable: one file per subset holds every weight the design uses (400 to 800). Only the latin file is
// preloaded; latin-ext and vietnamese load through their unicode-range when a page needs them.
export const zalandoSans = Zalando_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-zalando-sans',
});
