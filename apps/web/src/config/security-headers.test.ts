import { expect, test } from 'vitest';

import { buildContentSecurityPolicy, buildSecurityHeaders } from '~/config/security-headers';

test('CSP has the hardening directives and uses NO nonce (PPR-safe)', () => {
  const csp = buildContentSecurityPolicy(false);
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("base-uri 'self'");
  expect(csp).toContain("form-action 'self'");
  // ⭐ Không nonce → giữ static shell/PPR (nonce ép dynamic — docs Next).
  expect(csp).not.toContain('nonce');
});

/** The sources of each directive of a CSP. */
function directivesOf(csp: string): Map<string, string[]> {
  return new Map(
    csp.split('; ').map((directive) => {
      const [name = '', ...sources] = directive.split(' ');
      return [name, sources];
    }),
  );
}

// The Google tag of GA4 and Google Ads (NFR13, AC36–AC38 of PCAR-8): the sources of the CSP guide of Google
// (developers.google.com/tag-platform/security/guides/csp, updated 2026-11-10), "Google Analytics" with the endpoints of
// the advertising features of a property linked to Google Ads, and "Google Ads", and no source broader than theirs. The
// guide gives the scripts as script-src-elem, which falls back to script-src. Its https://*.google.<TLD> is, at the
// choice of the owner on PCAR-43 (2026-12-08), .com and the country domains of the markets of the visitors; the script
// of view-through conversions of Google Ads is let in too, beyond the script table of the guide.

/** The country domains of Google the owner chose for https://*.google.<TLD>, beside .com, in the order given. */
const MARKET_GOOGLE_DOMAINS = [
  'https://*.google.com.vn',
  'https://*.google.co.kr',
  'https://*.google.co.jp',
  'https://*.google.com.tw',
  'https://*.google.com.hk',
  'https://*.google.com.sg',
  'https://*.google.fr',
  'https://*.google.co.uk',
  'https://*.google.com.au',
  'https://*.google.ca',
];

test('NFR13 script-src lets the Google tag of GA4 and Google Ads load, and the script of view-through conversions', () => {
  expect(directivesOf(buildContentSecurityPolicy(false)).get('script-src')).toEqual([
    "'self'",
    "'unsafe-inline'",
    'https://www.googletagmanager.com',
    'https://www.googleadservices.com',
    'https://www.google.com',
    // gtag.js loads https://googleads.g.doubleclick.net/pagead/viewthroughconversion/… when it has an ID of Google Ads.
    'https://googleads.g.doubleclick.net',
  ]);
});

test('NFR13 the country domains of the markets reach img-src and connect-src, and no script comes from them', () => {
  const directives = directivesOf(buildContentSecurityPolicy(false));

  expect(directives.get('img-src')).toEqual(expect.arrayContaining(MARKET_GOOGLE_DOMAINS));
  expect(directives.get('connect-src')).toEqual(expect.arrayContaining(MARKET_GOOGLE_DOMAINS));
  for (const domain of MARKET_GOOGLE_DOMAINS) {
    expect(directives.get('script-src')).not.toContain(domain);
  }
});

test('NFR13 img-src lets the Google tag send its pixels, to the hosts of the guide only', () => {
  expect(directivesOf(buildContentSecurityPolicy(false)).get('img-src')).toEqual([
    "'self'",
    'blob:',
    'data:',
    'https://www.googletagmanager.com',
    'https://*.google-analytics.com',
    'https://*.google.com',
    ...MARKET_GOOGLE_DOMAINS,
    'https://*.g.doubleclick.net',
    'https://www.googleadservices.com',
    'https://googleads.g.doubleclick.net',
    'https://pagead2.googlesyndication.com',
    'https://www.google.com',
  ]);
});

test('NFR13 connect-src adds the hosts of the guide to self: the browser still calls no backend but the web', () => {
  // BFF: the browser calls the `/api/*` of the web only, and the server calls the api.
  expect(directivesOf(buildContentSecurityPolicy(false)).get('connect-src')).toEqual([
    "'self'",
    'https://www.googletagmanager.com',
    'https://*.google-analytics.com',
    'https://*.google.com',
    ...MARKET_GOOGLE_DOMAINS,
    'https://*.g.doubleclick.net',
    'https://pagead2.googlesyndication.com',
    'https://www.googleadservices.com',
    'https://googleads.g.doubleclick.net',
    'https://www.google.com',
    'https://ad.doubleclick.net',
  ]);
});

test('NFR13 frame-src lets the Google tag and the map of the Contact page open their frames, and no other of Google', () => {
  expect(directivesOf(buildContentSecurityPolicy(false)).get('frame-src')).toEqual([
    "'self'",
    'https://www.googletagmanager.com',
    'https://www.google.com/maps/embed',
  ]);
});

test('NFR13 the CSP has no source broader than the hosts of the guide', () => {
  const sources = [...directivesOf(buildContentSecurityPolicy(false)).values()].flat();

  expect(sources).not.toContain('https:');
  expect(sources).not.toContain('*');
  // The wildcards are those of the guide, each on a host of Google, with the country domains the owner chose.
  expect(new Set(sources.filter((source) => source.includes('*')))).toEqual(
    new Set([
      'https://*.google-analytics.com',
      'https://*.google.com',
      ...MARKET_GOOGLE_DOMAINS,
      'https://*.g.doubleclick.net',
    ]),
  );
});

test("ADR-0007 keeps style-src 'self' 'unsafe-inline' for the inline CSS of the pages", () => {
  expect(directivesOf(buildContentSecurityPolicy(false)).get('style-src')).toEqual([
    "'self'",
    "'unsafe-inline'",
  ]);
});

test('the dev CSP lets the Google tag load too, beside eval and the websocket of HMR', () => {
  const dev = directivesOf(buildContentSecurityPolicy(true));

  expect(dev.get('script-src')).toEqual([
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    'https://www.googletagmanager.com',
    'https://www.googleadservices.com',
    'https://www.google.com',
    'https://googleads.g.doubleclick.net',
  ]);
  expect(dev.get('connect-src')?.slice(0, 3)).toEqual(["'self'", 'ws:', 'wss:']);
  expect(dev.get('connect-src')).toContain('https://*.google-analytics.com');
});

test('prod CSP omits unsafe-eval/ws; dev adds them (React debug + HMR)', () => {
  const prod = buildContentSecurityPolicy(false);
  expect(prod).not.toContain('unsafe-eval');
  expect(prod).not.toContain('ws:');

  const dev = buildContentSecurityPolicy(true);
  expect(dev).toContain("'unsafe-eval'");
  expect(dev).toContain('ws:');
});

test('prod CSP upgrades insecure requests; dev does not, as WebKit would upgrade http://localhost to https', () => {
  // Chromium and Firefox leave localhost out of upgrade-insecure-requests; WebKit upgrades it, so the scripts of the
  // dev server never load and the page never hydrates there (AC7 of PCAR-8).
  expect(buildContentSecurityPolicy(false)).toContain('upgrade-insecure-requests');
  expect(buildContentSecurityPolicy(true)).not.toContain('upgrade-insecure-requests');
});

test('security headers include CSP + HSTS + nosniff + Referrer + frame-options + permissions', () => {
  const keys = buildSecurityHeaders(false).map((header) => header.key);
  expect(keys).toEqual(
    expect.arrayContaining([
      'Content-Security-Policy',
      'Strict-Transport-Security',
      'X-Content-Type-Options',
      'Referrer-Policy',
      'X-Frame-Options',
      'Permissions-Policy',
    ]),
  );
});
