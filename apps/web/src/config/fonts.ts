import { Noto_Sans_JP, Noto_Sans_KR, Noto_Sans_SC, Zalando_Sans } from 'next/font/google';

// Fonts of the "Lantern Drivers Web" design system (NFR4 and the Font decision of docs/specs/PCAR-8/plan.md).
// next/font downloads the files at build time and serves them from this origin, so the browser never calls Google and
// the CSP keeps `font-src 'self'`. Each font exposes a CSS variable that the font stacks of src/styles/tokens.css
// read; the class of each font goes on <html>.

// Zalando Sans, variable: one file per subset holds every weight the design uses (400 to 800). Only the latin file is
// preloaded; latin-ext and vietnamese load through their unicode-range when a page needs them. `swap` with the
// fallback metrics that Next computes keeps the layout still when the font arrives.
export const zalandoSans = Zalando_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-zalando-sans',
});

// Noto Sans KR, JP and SC, only on the pages in Korean, Japanese and Chinese: never preloaded, and `optional`, so a
// font that comes late is not swapped in and moves nothing. The page of a language puts the class of its font on
// <html>; the other pages fall back to the fonts of the device.
export const notoSansKr = Noto_Sans_KR({
  weight: ['400', '700'],
  preload: false,
  display: 'optional',
  variable: '--font-noto-sans-kr',
});

export const notoSansJp = Noto_Sans_JP({
  weight: ['400', '700'],
  preload: false,
  display: 'optional',
  variable: '--font-noto-sans-jp',
});

export const notoSansSc = Noto_Sans_SC({
  weight: ['400', '700'],
  preload: false,
  display: 'optional',
  variable: '--font-noto-sans-sc',
});
