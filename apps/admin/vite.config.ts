import { fileURLToPath, URL } from 'node:url';

import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig, type Plugin, type PluginOption } from 'vite';

// `pnpm build:analyze` (scripts/build-analyze.mjs) sets ANALYZE=true to emit an
// interactive treemap of the production bundle. Off by default so normal builds
// stay fast and never write a report into the deploy artifact.
const analyze = process.env['ANALYZE'] === 'true';

// What Caddy answers in the image besides the built files (apps/admin/Caddyfile, PCAR-29), answered the same way by the
// dev server, so the admin and its E2E tests see on this machine what they see on an environment:
// - /runtime-config.json, the configuration read at runtime (API Contract "Cấu hình lúc chạy của admin" of the plan of
//   PCAR-8): WEB_PUBLIC_URL, or the web app on this machine;
// - /robots.txt and X-Robots-Tag, which block every crawler (AC35).
// The CSP of the Caddyfile is left out: the dev server runs inline scripts for Fast Refresh, which it forbids.
const ROBOTS_TXT = 'User-agent: *\nDisallow: /\n';
const ROBOTS_TAG = 'noindex, nofollow';

function adminRuntimeFiles(): Plugin {
  const runtimeConfig = JSON.stringify({
    webUrl: process.env['WEB_PUBLIC_URL'] ?? 'http://localhost:3000',
  });
  return {
    name: 'admin-runtime-files',
    configureServer(server) {
      server.middlewares.use('/runtime-config.json', (_request, response) => {
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.setHeader('Cache-Control', 'no-store');
        response.end(runtimeConfig);
      });
      server.middlewares.use('/robots.txt', (_request, response) => {
        response.setHeader('Content-Type', 'text/plain; charset=utf-8');
        response.end(ROBOTS_TXT);
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    adminRuntimeFiles(),
    react(),
    // React Compiler (v1.0) — automatic memoization. Runs via Babel.
    // Matches the official `pnpm create vite` react-ts scaffold.
    babel({ presets: [reactCompilerPreset()] }),
    // Bundle analysis (opt-in). Vite ignores falsy plugins, so this stays
    // zero-cost unless ANALYZE=true. gzip/brotli sizes reflect what ships.
    analyze &&
      (visualizer({
        filename: 'bundle-stats.html',
        template: 'treemap',
        gzipSize: true,
        brotliSize: true,
        open: false,
      }) as PluginOption),
  ],
  resolve: {
    alias: {
      // Single absolute-import root for the whole app (removes ../../../ chains).
      // Must stay in sync with `paths` in tsconfig.app.json.
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // NOTE: the '@ui' alias (architecture seam #3) is intentionally added later
      // in Phase 1.2 (folder 20+), once a real UI adapter exists to point it at.
    },
  },
  server: {
    // PORT, as /ao-preview of ai-orchestrator sets it, and no other port when it is taken. /api/* goes to the API, as
    // Caddy does in the image: API_URL, or the api app on this machine (PCAR-1).
    port: Number(process.env['PORT'] ?? 5173),
    strictPort: true,
    proxy: { '/api': process.env['API_URL'] ?? 'http://localhost:3001' },
    headers: { 'X-Robots-Tag': ROBOTS_TAG },
  },
});
