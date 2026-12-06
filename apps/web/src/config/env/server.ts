import { createEnv } from '@t3-oss/env-nextjs';
import * as z from 'zod';

// ⭐ Import TƯƠNG ĐỐI (không dùng alias `~`) — DUY NHẤT ở đây, có lý do: file này nằm trên đường
// nạp `next.config.ts` (fail-fast), mà bộ biên dịch config của Next KHÔNG áp tsconfig `paths` cho
// import chuỗi → `~/config/env/client` sẽ "Cannot find module" lúc nạp config. `./client` resolve
// đúng ở CẢ config-transpile lẫn runtime. (Mọi file khác vẫn dùng `~`.)
import { clientEnv } from './client';
import {
  GA4_MEASUREMENT_ID_PATTERN,
  GOOGLE_ADS_ID_PATTERN,
  isUsableRevalidateSecret,
  SITE_INDEXING_ON,
  SITE_URL_PROTOCOL,
} from './env-rules';

/**
 * Env phía SERVER — biến chỉ-server (bí mật) + KẾ THỪA client qua `extends`.
 *
 * ⭐ `extends: [clientEnv]`: gộp env client vào → code server đọc MỘT `env` có đủ biến server lẫn `NODE_ENV` (kế
 * thừa). Client thì chỉ import `clientEnv` → không bao giờ thấy tên biến server.
 *
 * ⭐ Vì sao file này KHÔNG `import 'server-only'` (dù chứa secret): nó nằm trên đường import
 * fail-fast của `next.config.ts` (`import './src/config/env/server'`). `next.config` chạy ở
 * Node thuần (không phải bundle react-server) → `server-only` sẽ NÉM ngay lúc nạp config (bài
 * học folder 11: package thật throw trong Node). Bảo vệ ở đây = (1) bản thân việc TÁCH file
 * (client không import file này) + (2) chốt runtime của t3-env (đọc biến server ở client → throw).
 * Các module KHÔNG nằm trên đường config (`lib/http/*`) vẫn giữ `server-only`.
 *
 * Every value that differs between Development, Staging and Production is a server variable read when the server runs
 * (NFR15, ADR-0002): the deployer builds one image for the three of them. A variable the web can run without never
 * stops it: malformed, it counts as missing, and `env-issues.ts` logs it when the server starts.
 *
 * No `AUTH_SECRET`: the web has no account, form or cookie of its own (NFR20 of PCAR-8), so the sealed session cookie
 * of the template is gone with its sign-in (PCAR-13).
 */
export const env = createEnv({
  extends: [clientEnv],
  server: {
    // URL backend cho DAL phía server (BFF — folder 11); deploy có thể là URL nội bộ/riêng tư.
    API_URL: z.url(),
    // The public origin of this environment, such as https://private-car-v1-dev.ao.t2g.io.vn: the base of canonical,
    // hreflang, sitemap.xml, robots.txt and og:url. Required: without it the server does not start. Kept as an origin,
    // so a trailing slash never doubles the one of a path.
    SITE_URL: z.url({ protocol: SITE_URL_PROTOCOL }).transform((value) => new URL(value).origin),
    // The indexing flag: on only when it is exactly "true", off when it is missing or has any other value.
    SITE_INDEXING: z
      .string()
      .optional()
      .transform((value) => value === SITE_INDEXING_ON),
    // Measurement IDs: a malformed one counts as missing.
    GA4_MEASUREMENT_ID: z.string().regex(GA4_MEASUREMENT_ID_PATTERN).optional().catch(undefined),
    GOOGLE_ADS_ID: z.string().regex(GOOGLE_ADS_ID_PATTERN).optional().catch(undefined),
    // The secret the api sends to the revalidation webhook: under 32 bytes it counts as missing, and the webhook then
    // answers 503 to every call.
    REVALIDATE_SECRET: z.string().refine(isUsableRevalidateSecret).optional().catch(undefined),
    // The content of the naver-site-verification meta tag, set on Production only.
    NAVER_SITE_VERIFICATION: z
      .string()
      .trim()
      .optional()
      .transform((value) => value || undefined),
  },
  runtimeEnv: {
    API_URL: process.env.API_URL,
    SITE_URL: process.env.SITE_URL,
    SITE_INDEXING: process.env.SITE_INDEXING,
    GA4_MEASUREMENT_ID: process.env.GA4_MEASUREMENT_ID,
    GOOGLE_ADS_ID: process.env.GOOGLE_ADS_ID,
    REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
    NAVER_SITE_VERIFICATION: process.env.NAVER_SITE_VERIFICATION,
  },
  emptyStringAsUndefined: true,
  // The build script has no secret: the deployer of ai-orchestrator builds one image for every environment and gives
  // each its own secrets when the container starts, and `register()` of `src/instrumentation.ts` then checks them. pnpm
  // names the script in npm_lifecycle_event, and the workers of `next build` inherit it (PCAR-1).
  skipValidation: !!process.env.SKIP_ENV_VALIDATION || process.env.npm_lifecycle_event === 'build',
});
