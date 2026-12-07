'use client';

import { type ReactNode } from 'react';

import { ThemeProvider as NextThemesProvider } from 'next-themes';

import { DEFAULT_THEME_CHOICE, THEME_ATTRIBUTE, THEME_STORAGE_KEY } from '~/config/theme';

import { ThemeFirstFrame } from './theme-first-frame';

// ─────────────────────────────────────────────────────────────────────────────
// DEV-ONLY — nuốt cảnh báo FALSE-POSITIVE của React 19: "Encountered a script tag
// while rendering React component". next-themes chèn <script> anti-FOUC; React 19
// cảnh báo MỌI <script> render phía CLIENT (script render client KHÔNG tự chạy).
// Đổi locale = next-intl re-render layout [locale] TRÊN CLIENT (router.replace đổi
// segment) → next-themes re-emit <script> lúc client-render → cảnh báo nổ (dòng 99).
// Vì sao đây là false-positive an toàn: <script> CHẠY ĐÚNG lúc SSR (anti-FOUC còn
// nguyên), lúc re-render nó vô-hại (no-op). Vì sao KHÔNG có cách "đúng hơn":
//   • next-themes unmaintained (>1 năm không release) → không có fix thượng nguồn;
//   • <html lang={locale}> BẮT BUỘC ở [locale] → đổi locale PHẢI re-render <html>
//     + toàn cây bên trong (gồm provider) → KHÔNG nâng provider ra ngoài vùng
//     re-render được. → Lọc cảnh báo = cách thực dụng, đồng thuận (shadcn-ui #10104).
// Phủ luôn <JsonLd> (cùng lớp: <script type="application/ld+json"> inline). Hạn chế:
// ẩn MỌI cảnh báo "script tag" (chấp nhận — DEV-only + khớp thông điệp chính xác).
// Prod KHÔNG ảnh hưởng: React strip cảnh báo ở prod + khối bị guard NODE_ENV (DCE).
// Cờ idempotent chống Fast-Refresh bọc chồng wrapper. Chi tiết: docs 22 §4.1.
// ─────────────────────────────────────────────────────────────────────────────
type PatchedConsoleError = typeof console.error & { __scriptTagWarningSilenced?: true };

if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
  const current = console.error as PatchedConsoleError;
  if (!current.__scriptTagWarningSilenced) {
    const original = console.error;
    const patched = ((...args: unknown[]) => {
      if (typeof args[0] === 'string' && args[0].includes('Encountered a script tag')) return;
      original(...args);
    }) as PatchedConsoleError;
    patched.__scriptTagWarningSilenced = true;
    console.error = patched;
  }
}

/**
 * The light and dark theme of the web (ADR-0003, AC18, AC19 of PCAR-8), the one place that sets up next-themes.
 *
 * - `attribute="data-mode"` puts `data-mode="light|dark"` on `<html>`, which the four theme blocks of tokens.css read
 *   with `data-holiday`. An attribute of its own leaves the class of next/font on `<html>` alone.
 * - `defaultTheme="system"` and `enableSystem`: a visitor who has chosen nothing gets the theme of the device, and
 *   follows it when it changes.
 * - The choice lives in localStorage, never in a cookie (NFR20), so the server reads nothing of the request for it.
 * - First frame (AC18): next-themes renders a small blocking script at the start of `<body>`, before any content, that
 *   reads localStorage and `prefers-color-scheme` and sets `data-mode` and `color-scheme` before the first paint. It
 *   changes `<html>` before hydration, which `suppressHydrationWarning` on `<html>` covers. tokens.css declares no
 *   `color-scheme`: next-themes owns it. `ThemeFirstFrame` does the same from the `<head>` of every response, so the
 *   error document of the 404 page, which has none of the HTML of the layout, paints the right mode from its first
 *   frame too.
 * - `disableTransitionOnChange` turns CSS transitions off while the theme changes, so the colours do not fade one by one.
 * - The inline script fits the CSP of the web (`script-src 'self' 'unsafe-inline'`), with no nonce.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute={THEME_ATTRIBUTE}
      storageKey={THEME_STORAGE_KEY}
      defaultTheme={DEFAULT_THEME_CHOICE}
      enableSystem
      disableTransitionOnChange
    >
      <ThemeFirstFrame />
      {children}
    </NextThemesProvider>
  );
}
