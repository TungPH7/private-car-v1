import { createEnv } from '@t3-oss/env-nextjs';
import * as z from 'zod';

/**
 * Env phía CLIENT — an toàn cho bundle trình duyệt: CHỈ biến `NEXT_PUBLIC_*` + `shared`.
 *
 * ⭐ Vì sao TÁCH client/server thành 2 file ở folder 15 (folder 07 gộp 1 file):
 *  - File env GỘP làm lọt **tên** biến server (vd `API_URL`) vào bundle client — t3-env
 *    chặn ĐỌC giá trị nhưng tên schema vẫn ở đó. Khi đã có secret nhạy cảm → tách để code
 *    client KHÔNG bao giờ tham chiếu schema server.
 *  - `clientEnv` chỉ chứa biến công khai → import từ Client Component an toàn tuyệt đối.
 *  - `server.ts` `extends: [clientEnv]` → code server vẫn có MỘT `env` đủ cả hai phía.
 *
 * No `NEXT_PUBLIC_*` variable: Next writes their values into the build, and the deployer of ai-orchestrator builds one
 * image for Development, Staging and Production. A value that differs between them, such as the public URL of the web
 * (SITE_URL), is a server variable of `server.ts`, read when the server runs (NFR15, ADR-0002).
 */
export const clientEnv = createEnv({
  client: {},
  shared: {
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  },
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
  },
  emptyStringAsUndefined: true,
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
