import {
  GA4_MEASUREMENT_ID_PATTERN,
  GOOGLE_ADS_ID_PATTERN,
  isUsableRevalidateSecret,
} from '~/config/env/env-rules';
import { type Logger, type LogLevel } from '~/lib/logger/logger';

/**
 * The server variables the web runs without, and what the server logs about them when it starts (plan of PCAR-8,
 * Environment Variables). The env schema of `server.ts` reads each of them as missing; this report tells the deployer
 * why a feature is off:
 * - a malformed GA4 or Google Ads ID: WARN, and the web loads no tag for it;
 * - a missing webhook secret, or one under 32 bytes: ERROR, and the webhook answers 503 to every call.
 *
 * The report names the variable and never its value, which may be a secret.
 */

export type EnvSource = Readonly<Record<string, string | undefined>>;

export type EnvIssue = {
  level: Extract<LogLevel, 'warn' | 'error'>;
  message: EnvIssueMessage;
  variable: string;
};

export const ENV_ISSUE_MESSAGES = {
  malformedIgnored: 'env.malformed_ignored',
  revalidateSecretUnusable: 'env.revalidate_secret_unusable',
} as const;

type EnvIssueMessage = (typeof ENV_ISSUE_MESSAGES)[keyof typeof ENV_ISSUE_MESSAGES];

// The optional IDs: missing is fine (Development and Staging have none), malformed is a warning.
const OPTIONAL_IDS = [
  { variable: 'GA4_MEASUREMENT_ID', pattern: GA4_MEASUREMENT_ID_PATTERN },
  { variable: 'GOOGLE_ADS_ID', pattern: GOOGLE_ADS_ID_PATTERN },
] as const;

/** The issues of the variables in `source`, such as `process.env`, in a fixed order. */
export function findEnvIssues(source: EnvSource): EnvIssue[] {
  const issues: EnvIssue[] = [];

  for (const { variable, pattern } of OPTIONAL_IDS) {
    const value = source[variable];
    if (value && !pattern.test(value)) {
      issues.push({ level: 'warn', message: ENV_ISSUE_MESSAGES.malformedIgnored, variable });
    }
  }

  const secret = source.REVALIDATE_SECRET;
  if (!secret || !isUsableRevalidateSecret(secret)) {
    issues.push({
      level: 'error',
      message: ENV_ISSUE_MESSAGES.revalidateSecretUnusable,
      variable: 'REVALIDATE_SECRET',
    });
  }

  return issues;
}

/** Logs each issue of `source` at its level, with the name of the variable. */
export function reportEnvIssues(source: EnvSource, logger: Logger): void {
  for (const { level, message, variable } of findEnvIssues(source)) {
    logger[level](message, { variable });
  }
}
