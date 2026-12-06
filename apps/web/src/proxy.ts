import createMiddleware from 'next-intl/middleware';
import { type NextRequest, NextResponse } from 'next/server';

import { defaultLocale, isLocale } from '~/config/i18n';
import { routing } from '~/i18n/routing';

const handleI18nRouting = createMiddleware(routing);

/** The permanent redirect of `/` (SEO section of the SPEC of PCAR-8): it gathers the signals of `/` on `/en`. */
const PERMANENT_REDIRECT = 308;

/**
 * Proxy (Next 16 renamed `middleware.ts` to `proxy.ts`): the routing of languages of ADR-0004.
 *
 * - `/` answers 308 to `/en` and keeps its query, so `gclid` and `utm_*` survive (AC14); it never guesses the language.
 * - A first segment that is no supported language, such as `/de`, is rewritten to `/en/<path>`: no page matches it, so
 *   the English 404 answers with a real HTTP 404 before the stream starts (AC15, USR-ERR01).
 * - A path with a supported language goes on through next-intl, with no detection, cookie or `Link` header.
 *
 * Not a security boundary (CVE-2025-29927): routing only.
 */
export default function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  if (pathname === '/') {
    const target = request.nextUrl.clone();
    target.pathname = `/${defaultLocale}`;
    return NextResponse.redirect(target, PERMANENT_REDIRECT);
  }

  const firstSegment = pathname.split('/')[1] ?? '';
  if (!isLocale(firstSegment)) {
    const target = request.nextUrl.clone();
    target.pathname = `/${defaultLocale}${pathname}`;
    return NextResponse.rewrite(target);
  }

  return handleI18nRouting(request);
}

export const config = {
  // Skip the internals of Next and every path with a dot (assets: .css, .js, .png…), so the proxy runs on pages only.
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
