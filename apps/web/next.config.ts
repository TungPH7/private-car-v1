import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// ⭐ Validate env NGAY khi nạp config → `next dev` FAIL SỚM nếu env thiếu/sai (trước cả khi compile), thay vì lỗi mơ
// hồ lúc chạy (khuyến nghị t3-env). The build script skips the check: see skipValidation in src/config/env/server.ts.
import './src/config/env/server';

// Security headers + CSP (folder 19). Import TƯƠNG ĐỐI (không `~`) — bộ biên dịch config của Next
// KHÔNG áp tsconfig `paths` (bài học folder 15). File thuần 0-dep.
import { buildSecurityHeaders } from './src/config/security-headers';

// The experimental flags, each an approved exception of the "no experimental" rule (§0.5 of
// docs/coding-conventions/v1/00-tech-stack.md): `inlineCss` (ADR-0007) and the low-memory `cpus: 1`. Relative import, as
// above.
import { buildExperimental } from './src/config/next-experimental';

// `NEXT_BUILD_LOW_MEM=1`: the opt-in low-memory build, one static-generation worker instead of (cores − 1) (folder 12;
// see src/config/next-experimental.ts). Not set: a real build keeps the default parallelism.
const lowMemBuild = process.env.NEXT_BUILD_LOW_MEM === '1';

const nextConfig: NextConfig = {
  // The Dockerfile of ai-orchestrator runs .next/standalone: a server with only the modules it uses (PCAR-1).
  output: 'standalone',

  // ⭐ Folder 10 — Cache Components: dynamic-by-default + opt-in cache (`use cache` /
  // `cacheLife` / `cacheTag`) + PPR (static shell + streaming). Cờ TOP-LEVEL (16.2.9 không
  // còn experimental; gộp ppr + dynamicIO + useCache thành một). Đánh đổi: static export &
  // edge runtime KHÔNG hỗ trợ (ta deploy Node/platform → OK).
  cacheComponents: true,

  // ⭐ Folder 20 — React Compiler (auto-memoization). Cờ TOP-LEVEL (16.x đã tốt nghiệp khỏi
  // `experimental`; KHÔNG vi phạm luật no-experimental §5 — đây là tuỳ chọn ổn định + RC vừa lên
  // 1.0 stable). Bù renders thừa tự động → bớt useMemo/useCallback tay. Tương thích Turbopack:
  // Next chèn một tối ưu SWC chỉ áp Babel-plugin (`babel-plugin-react-compiler`) cho file CÓ JSX/Hook
  // → build chậm hơn rất ít so với "Babel mọi file". Header/CSP/PPR KHÔNG đổi (chỉ tối ưu render).
  reactCompiler: true,

  // ⭐ Folder 20 — pino (LogSink server-only, folder 18→20): KHÔNG bundle pino, để Node `require` lúc
  // runtime → tránh Turbopack 16 vỡ bundling khi truy vết worker_threads của pino (vercel/next.js#86099).
  // Next 16.1+ đã TỰ thêm pino vào danh sách này; ta khai TƯỜNG MINH cho rõ ý + chống đổi danh sách ngầm.
  serverExternalPackages: ['pino'],

  // The dev tools indicator of `next dev` sits bottom-left by default, on top of the first link of the
  // home page nav (About): a click there lands on the indicator. The E2E of ai-orchestrator runs on
  // `next dev` (root playwright.config.ts), so it moves to the empty bottom-right corner. Errors still
  // show as before (docs: next-config-js/devIndicators).
  devIndicators: { position: 'bottom-right' },

  // ⭐ Folder 20 — next/image: allowlist host ảnh REMOTE được tối ưu (bảo mật phía SERVER). Trình duyệt
  // CHỈ thấy `/_next/image?...` (same-origin) — optimizer FETCH host remote ở SERVER rồi proxy về → nên
  // CSP `img-src 'self'` (folder 19) VẪN ĐỦ, KHÔNG phải nới host (song song "thắng lợi BFF" connect-src).
  // picsum.photos = ảnh placeholder demo (backend trả URL ảnh giả example.com). Ảnh CDN THẬT → thêm host vào đây.
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'picsum.photos' }],
  },

  // Metadata never streams: by default Next 16 streams it to the end of `<body>` for every browser but the bots it
  // knows to read HTML only. Matching every user agent keeps the title, canonical, hreflang and Open Graph tags in the
  // `<head>` of the response, for Naver and Baidu too (ADR-0002, SEO section of the SPEC of PCAR-8). The pages of
  // `[locale]` block until their `<head>` is ready anyway, so this costs nothing.
  htmlLimitedBots: /.*/,

  // ADR-0007: the CSS of a page goes in a `<style>` tag of the `<head>` instead of a `<link rel="stylesheet">` (FCP of
  // AC39 of PCAR-8), and a low-memory build runs one worker. One block holds both flags, so neither overrides the other.
  experimental: buildExperimental({ lowMemBuild }),

  // ⭐ Security headers + CSP (folder 19) — áp cho MỌI response. CSP TĨNH (không nonce) để GIỮ
  // cacheComponents/PPR (nonce ép dynamic → mất static shell, docs Next). Header là tầng RESPONSE,
  // KHÔNG ảnh hưởng render → routes vẫn `◐` PPR. Dev nới `unsafe-eval`/`ws:` cho React-debug + HMR.
  // eslint-disable-next-line @typescript-eslint/require-await -- NextConfig.headers() khai trả Promise (async-by-contract); không có await thật, giống use-cache folder 10.
  async headers() {
    const isDev = process.env.NODE_ENV === 'development';
    return [{ source: '/(.*)', headers: buildSecurityHeaders(isDev) }];
  },

  // Các tuỳ chọn còn lại bật dần theo đúng folder dạy nó:
  //   • reactCompiler         → folder 20 (performance — cần babel-plugin-react-compiler)
  //   • images.remotePatterns → folder 20 (next/image)
  //   • typedRoutes           → folder 08 (routing, nếu muốn <Link> type-safe)
  // Turbopack là bundler MẶC ĐỊNH của Next 16 (dev + build) → không cần khai báo gì;
  // muốn quay lại webpack thì chạy `next build --webpack`.
};

// next-intl (folder 09): bọc NextConfig + trỏ tới file getRequestConfig.
// Plugin lo wiring messages/locale cho RSC + client; env import ở trên vẫn fail-fast trước.
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

export default withNextIntl(nextConfig);
