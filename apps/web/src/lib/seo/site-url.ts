import 'server-only';

import { env } from '~/config/env/server';

/**
 * Origin CÔNG KHAI của site (đã bỏ dấu `/` cuối) — nguồn DUY NHẤT cho mọi URL tuyệt đối SEO
 * (sitemap.xml, robots.txt, JSON-LD). `metadataBase` (root layout) lo việc ghép URL tuyệt đối
 * cho các field trong `Metadata` nên ở ĐÓ chỉ cần path tương đối; sitemap/robots/JSON-LD KHÔNG
 * qua metadataBase nên phải tự ghép absolute qua helper này.
 *
 * It is the SITE_URL of the server, read when a page renders and never written into the build (NFR15, ADR-0002): one
 * image serves Development, Staging and Production, each with its own canonical URLs. A route that calls it renders at
 * request time, after `await connection()`.
 */
export function getSiteUrl(): string {
  // The env schema keeps SITE_URL as an origin, and the server does not start without it. It may be missing only where
  // the env is not checked, during `next build` (skipValidation of server.ts), hence the wider type: reading it there
  // would write a wrong URL into a prerendered page.
  const siteUrl = env.SITE_URL as string | undefined;
  if (!siteUrl) {
    throw new Error(
      'SITE_URL is not set: read the site URL at request time, after `await connection()`.',
    );
  }
  return siteUrl.replace(/\/$/, '');
}

/** Ghép path tương đối → URL TUYỆT ĐỐI dựa trên URL công khai của site. */
export function absoluteUrl(path: string): string {
  return `${getSiteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}
