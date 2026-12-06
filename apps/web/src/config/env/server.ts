import { createEnv } from '@t3-oss/env-nextjs';
import * as z from 'zod';

// ⭐ Import TƯƠNG ĐỐI (không dùng alias `~`) — DUY NHẤT ở đây, có lý do: file này nằm trên đường
// nạp `next.config.ts` (fail-fast), mà bộ biên dịch config của Next KHÔNG áp tsconfig `paths` cho
// import chuỗi → `~/config/env/client` sẽ "Cannot find module" lúc nạp config. `./client` resolve
// đúng ở CẢ config-transpile lẫn runtime. (Mọi file khác vẫn dùng `~`.)
import { clientEnv } from './client';

/**
 * Env phía SERVER — biến chỉ-server (bí mật) + KẾ THỪA client qua `extends`.
 *
 * ⭐ `extends: [clientEnv]`: gộp env client vào → code server đọc MỘT `env` có đủ
 * `API_URL` (server) lẫn `NEXT_PUBLIC_SITE_URL`/`NODE_ENV` (kế thừa). Client thì
 * chỉ import `clientEnv` → không bao giờ thấy tên biến server.
 *
 * ⭐ Vì sao file này KHÔNG `import 'server-only'` (dù chứa secret): nó nằm trên đường import
 * fail-fast của `next.config.ts` (`import './src/config/env/server'`). `next.config` chạy ở
 * Node thuần (không phải bundle react-server) → `server-only` sẽ NÉM ngay lúc nạp config (bài
 * học folder 11: package thật throw trong Node). Bảo vệ ở đây = (1) bản thân việc TÁCH file
 * (client không import file này) + (2) chốt runtime của t3-env (đọc biến server ở client → throw).
 * Các module KHÔNG nằm trên đường config (`lib/http/*`) vẫn giữ `server-only`.
 *
 * No `AUTH_SECRET`: the web has no account, form or cookie of its own (NFR20 of PCAR-8), so the sealed session cookie
 * of the template is gone with its sign-in (PCAR-13).
 */
export const env = createEnv({
  extends: [clientEnv],
  server: {
    // URL backend cho DAL phía server (BFF — folder 11); deploy có thể là URL nội bộ/riêng tư.
    API_URL: z.url(),
  },
  runtimeEnv: {
    API_URL: process.env.API_URL,
  },
  emptyStringAsUndefined: true,
  // The build script has no secret: the deployer of ai-orchestrator builds one image for every environment and gives
  // each its own secrets when the container starts, and the first import of this file then checks them. pnpm names the
  // script in npm_lifecycle_event, and the workers of `next build` inherit it (PCAR-1).
  skipValidation: !!process.env.SKIP_ENV_VALIDATION || process.env.npm_lifecycle_event === 'build',
});
