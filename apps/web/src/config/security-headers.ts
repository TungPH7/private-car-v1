// Security headers + Content-Security-Policy — THUẦN, 0-dep. Tách ra file riêng (thay vì nhét inline
// trong next.config) để: (1) unit-test được chính sách; (2) một nguồn-sự-thật cho policy; (3) giữ
// next.config gọn.
//
// ⚠️ File này được next.config.ts import bằng ĐƯỜNG DẪN TƯƠNG ĐỐI (`./src/config/security-headers`)
// — bộ biên dịch config của Next KHÔNG áp tsconfig `paths` (`~`) (bài học folder 15). Vì vậy file
// PHẢI thuần (KHÔNG `~` alias, KHÔNG `server-only`, KHÔNG dep). Test thì import qua `~` (Vitest resolve).

type GoogleTagDirective = 'script-src' | 'img-src' | 'connect-src' | 'frame-src';

/**
 * The country domains of Google that `https://*.google.<TLD>` of the guide stands for, beside `.com`: the markets of the
 * visitors, as the owner chose on PCAR-43 (2026-12-08). Each of the 187 domains of google.com/supported_domains would
 * take the CSP header from about 0.9 KB to 8.9 KB; a visitor of another country loses the remarketing pixel only.
 */
const MARKET_GOOGLE_TLDS = [
  'com.vn',
  'co.kr',
  'co.jp',
  'com.tw',
  'com.hk',
  'com.sg',
  'fr',
  'co.uk',
  'com.au',
  'ca',
] as const;

/** `https://*.google.<TLD>` for `.com` and each country domain of the markets. */
const GOOGLE_DOMAIN_SOURCES = ['com', ...MARKET_GOOGLE_TLDS].map(
  (tld) => `https://*.google.${tld}`,
);

/**
 * The sources the Google tag (gtag.js) needs for GA4 and Google Ads, as the CSP guide of Google lists them
 * (https://developers.google.com/tag-platform/security/guides/csp, updated 2026-11-10), one table each, and no source
 * broader than theirs (NFR13, AC36–AC38 of PCAR-8). The guide gives the scripts as `script-src-elem`, which falls back
 * to `script-src`. Its `https://*.google.<TLD>` is `GOOGLE_DOMAIN_SOURCES`, which holds `https://www.google.<TLD>` too.
 */
const GOOGLE_TAG_SOURCES: readonly Readonly<Record<GoogleTagDirective, readonly string[]>>[] = [
  // "Google Analytics", with the endpoints of the advertising features of a property linked to Google Ads.
  {
    'script-src': ['https://www.googletagmanager.com'],
    'img-src': [
      'https://www.googletagmanager.com',
      'https://*.google-analytics.com',
      ...GOOGLE_DOMAIN_SOURCES,
      'https://*.g.doubleclick.net',
    ],
    'connect-src': [
      'https://www.googletagmanager.com',
      'https://*.google-analytics.com',
      ...GOOGLE_DOMAIN_SOURCES,
      'https://*.g.doubleclick.net',
      'https://pagead2.googlesyndication.com',
    ],
    'frame-src': ['https://www.googletagmanager.com'],
  },
  // "Google Ads": Conversion, Remarketing and Conversion Linker.
  {
    'script-src': [
      'https://www.googletagmanager.com',
      'https://www.googleadservices.com',
      'https://www.google.com',
      // Beyond the script table of the guide, as the owner chose on PCAR-43 (2026-12-08): with an ID of Google Ads,
      // gtag.js loads the script of view-through conversions from https://googleads.g.doubleclick.net/pagead/
      // viewthroughconversion/…, and a CSP that blocks it leaves an error in the console.
      'https://googleads.g.doubleclick.net',
    ],
    'img-src': [
      'https://www.googletagmanager.com',
      'https://www.googleadservices.com',
      'https://googleads.g.doubleclick.net',
      'https://pagead2.googlesyndication.com',
      'https://www.google.com',
    ],
    'connect-src': [
      'https://www.googletagmanager.com',
      'https://www.googleadservices.com',
      'https://googleads.g.doubleclick.net',
      'https://pagead2.googlesyndication.com',
      'https://www.google.com',
      'https://ad.doubleclick.net',
    ],
    'frame-src': ['https://www.googletagmanager.com'],
  },
];

/**
 * The frame of the map of the Contact page (USR-INFO02.7 of Epic PCAR-152): the embed page of Google Maps alone, the one
 * address the api accepts for the map. A source with a path and no `/` at its end matches that path only.
 */
const GOOGLE_MAPS_EMBED = 'https://www.google.com/maps/embed';

/** The sources of the Google tag for one directive, each once, in the order of the guide. */
function googleTagSources(directive: GoogleTagDirective): string {
  const sources = new Set(GOOGLE_TAG_SOURCES.flatMap((table) => table[directive]));
  return [...sources].join(' ');
}

/**
 * ⭐ CHIẾN LƯỢC CSP = static (KHÔNG nonce) → GIỮ cacheComponents/PPR (folder 10-17).
 *
 * Docs Next chính thức: **nonce-based CSP KHÔNG tương thích PPR** — nonce sinh per-request nên phải
 * render DYNAMIC; static shell prerender lúc build không có nonce. Dùng nonce ⇒ ép TOÀN BỘ trang
 * dynamic ⇒ mất static shell + CDN cache + PPR. Ta đã đầu tư PPR xuyên suốt folder 10-17 → chọn CSP
 * tĩnh, đổi lại `script-src 'unsafe-inline'` (không nonce thì Next cần nó cho inline bootstrap script
 * — `self.__next_f` RSC payload + hydration). Đây là đánh đổi CÓ CHỦ ĐÍCH, không phải bỏ sót.
 *
 * Muốn bỏ `unsafe-inline` mà vẫn tĩnh: `experimental.sri` (hash-based) — nhưng EXPERIMENTAL → vi phạm
 * luật "cấm experimental trong prod" (plan §5) → để dành. Muốn strict-dynamic: nonce → mất PPR.
 *
 * `isDev`: dev cần `'unsafe-eval'` (React dùng eval dựng stack lỗi — docs Next; prod KHÔNG cần) +
 * `ws:`/`wss:` ở `connect-src` cho HMR websocket của Next dev.
 *
 * The hosts of the Google tag are there in every environment: Next writes these headers at build time, and the IDs of
 * GA4 and Google Ads are read when the server runs (NFR15). A page with no ID still loads nothing of Google (AC37).
 */
export function buildContentSecurityPolicy(isDev: boolean): string {
  const directives = [
    `default-src 'self'`,
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} ${googleTagSources('script-src')}`,
    `style-src 'self' 'unsafe-inline'`, // Next + CSS-in-JS chèn <style> inline
    // next/image qua /_next/image = self; the pixels of the Google tag (GA4, Google Ads).
    `img-src 'self' blob: data: ${googleTagSources('img-src')}`,
    `font-src 'self'`,
    // ⭐ BFF (folder 11) = thắng lợi server-first cho CSP: trình duyệt CHỈ gọi `/api/*` của CHÍNH ta
    // (server mới gọi backend NestJS) → `connect-src 'self'` là đủ cho backend. KHÁC SPA sibling phải mở
    // `connect-src` tới origin backend (vì SPA gọi backend trực tiếp từ trình duyệt). Dev: +ws cho HMR. Beside it,
    // the hits of the Google tag.
    `connect-src 'self'${isDev ? ' ws: wss:' : ''} ${googleTagSources('connect-src')}`,
    // The frame of the Google tag, and the map of the Contact page; 'self' as default-src gave it before.
    `frame-src 'self' ${googleTagSources('frame-src')} ${GOOGLE_MAPS_EMBED}`,
    `object-src 'none'`, // chặn <object>/<embed>/<applet> (vector chèn plugin)
    `base-uri 'self'`, // chặn <base> bị chèn để đổi base URL (đánh lừa đường dẫn tương đối)
    `form-action 'self'`, // form chỉ submit về self (Server Action POST = self)
    `frame-ancestors 'none'`, // chống clickjacking (tương đương X-Frame-Options: DENY, bản CSP mới)
    // Upgrades http subresources to https, in production only: Chromium and Firefox leave localhost out of it, but
    // WebKit upgrades http://localhost too, so on the dev server its scripts never load and the page never hydrates
    // (AC7 of PCAR-8, PCAR-23).
    ...(isDev ? [] : [`upgrade-insecure-requests`]),
  ];
  return directives.join('; ');
}

export interface HttpHeader {
  key: string;
  value: string;
}

/**
 * Bộ header bảo mật áp cho MỌI response (next.config `headers()`), bổ sung quanh CSP. Đây là các
 * "default rủi-ro-thấp" (best practice: thêm trước, rồi mới siết CSP). KHÔNG đụng rendering → an toàn
 * với cacheComponents/PPR (header là tầng response, không phải tầng render).
 */
export function buildSecurityHeaders(isDev: boolean): HttpHeader[] {
  return [
    { key: 'Content-Security-Policy', value: buildContentSecurityPolicy(isDev) },
    // HSTS: ép HTTPS 2 năm + subdomain + preload. Trình duyệt CHỈ tôn trọng qua HTTPS → vô hại trên
    // localhost http (bị bỏ qua). Đặt sẵn để prod (sau TLS) tự an toàn.
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    { key: 'X-Content-Type-Options', value: 'nosniff' }, // chặn MIME-sniffing (trình duyệt không đoán kiểu)
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, // rò ít referrer khi sang origin khác
    { key: 'X-Frame-Options', value: 'DENY' }, // fallback cho trình duyệt cũ chưa hiểu frame-ancestors
    // Tắt API nhạy cảm không dùng (camera/mic/định vị) + browsing-topics (FLoC/Topics).
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
    },
  ];
}
