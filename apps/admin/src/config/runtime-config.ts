import { z } from 'zod';

import { logger } from '@/lib/logger/app-logger';

/**
 * Configuration the admin reads at runtime, not at build time (NFR15 of PCAR-8): one image serves Development,
 * Staging and Production, so a value that differs by environment cannot be written into the bundle.
 *
 * Caddy in the image answers GET /runtime-config.json from the variables of the container (apps/admin/Caddyfile), and
 * the dev server answers it from the same variables (vite.config.ts). It does not go through the API.
 */
export const RUNTIME_CONFIG_PATH = '/runtime-config.json';

const runtimeConfigSchema = z.object({
  // The public URL of the web of the same environment, from WEB_PUBLIC_URL. Empty when the variable is not set. Only
  // http(s): the value ends up in the href of a link, where javascript: would run.
  webUrl: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]),
});

export interface RuntimeConfig {
  /** The home of the web of the same environment, or null when there is none: the "View on web" button hides. */
  readonly webUrl: string | null;
}

/** No URL of the web: what the admin falls back to when the file is missing or wrong. */
const NO_RUNTIME_CONFIG: RuntimeConfig = { webUrl: null };

/**
 * Reads /runtime-config.json. It never rejects: the values it carries are optional extras, such as the link to the
 * web, so a missing or wrong file hides them and logs a warning instead of stopping the admin.
 */
export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  try {
    const response = await fetch(RUNTIME_CONFIG_PATH, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
      logger.warn('[runtime-config] The server answered with an error', {
        status: response.status,
      });
      return NO_RUNTIME_CONFIG;
    }

    const parsed = runtimeConfigSchema.safeParse(await response.json());
    if (!parsed.success) {
      logger.warn('[runtime-config] The file has the wrong shape', {
        issues: z.prettifyError(parsed.error),
      });
      return NO_RUNTIME_CONFIG;
    }

    return { webUrl: parsed.data.webUrl === '' ? null : parsed.data.webUrl };
  } catch (error) {
    // A network failure, or a body that is not JSON, such as index.html from a server that lacks the route.
    logger.warn('[runtime-config] The file could not be read', { error: String(error) });
    return NO_RUNTIME_CONFIG;
  }
}
