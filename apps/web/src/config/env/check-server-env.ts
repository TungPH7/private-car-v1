import { reportEnvIssues } from '~/config/env/env-issues';
import { type Logger } from '~/lib/logger/logger';

/**
 * The env of the server, checked when it starts (NFR15 of PCAR-8, plan: Environment Variables). Node only: `register()`
 * of `src/instrumentation.ts` loads it by a dynamic import in its Node.js branch, as it does pino, since the Edge build
 * of instrumentation refuses `process.exit`.
 *
 * The standalone server of the image does not load next.config.ts, so this is where the web refuses to start without
 * SITE_URL: Next only logs an error thrown by `register()` and then answers 500 on every path, so the process exits,
 * and the deployer sees it at once. t3-env has already printed which variables are wrong, by name. The variables the web
 * runs without are logged next, WARN or ERROR, by name only.
 */
export async function checkServerEnv(logger: Logger): Promise<void> {
  try {
    await import('~/config/env/server');
  } catch (error) {
    logger.error('env.invalid', { error: error instanceof Error ? error.message : String(error) });
    process.exit(1);
  }
  reportEnvIssues(process.env, logger);
}
