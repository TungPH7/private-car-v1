import { Noto_Sans_JP, Noto_Sans_KR, Noto_Sans_SC } from 'next/font/google';

// Fonts of the pages in Korean, Japanese and Chinese (NFR4 and the Font decision of docs/specs/PCAR-8/plan.md), after
// Zalando Sans in the font stacks --font-sans-ko, --font-sans-ja and --font-sans-zh of src/styles/tokens.css.
//
// Import this module only where a page in one of those languages needs it: next/font puts the CSS of all three fonts,
// about 120 unicode-range slices per font and weight, into the CSS of every page that imports it. No page imports it
// yet; the item that adds the languages (Story 8 of PCAR-8) puts the class of the font on <html> of its pages.
//
// Never preloaded, and `optional`: a font that comes late is not swapped in, so it moves nothing. The other pages
// fall back to the fonts of the device.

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
