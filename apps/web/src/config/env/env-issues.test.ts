// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { findEnvIssues, reportEnvIssues } from '~/config/env/env-issues';
import { createLogger, type LogRecord } from '~/lib/logger/logger';

// What the server logs when it starts, for the variables it runs without (plan of PCAR-8, Environment Variables): a
// malformed GA4 or Google Ads ID is a WARN, a missing or short webhook secret an ERROR. SITE_URL is not here: without
// it the server does not start at all.

const SECRET_OF_32_BYTES = 'a'.repeat(32);
const ALL_GOOD = {
  GA4_MEASUREMENT_ID: 'G-TEST000000',
  GOOGLE_ADS_ID: 'AW-000000000',
  REVALIDATE_SECRET: SECRET_OF_32_BYTES,
};

describe('findEnvIssues', () => {
  test('finds nothing when every variable is well formed', () => {
    expect(findEnvIssues(ALL_GOOD)).toEqual([]);
  });

  test('a missing GA4 or Google Ads ID is no issue: Development and Staging have none', () => {
    expect(findEnvIssues({ REVALIDATE_SECRET: SECRET_OF_32_BYTES })).toEqual([]);
  });

  test('a malformed GA4 ID is a warning', () => {
    expect(findEnvIssues({ ...ALL_GOOD, GA4_MEASUREMENT_ID: 'UA-12345-1' })).toEqual([
      { level: 'warn', message: 'env.malformed_ignored', variable: 'GA4_MEASUREMENT_ID' },
    ]);
  });

  test('a malformed Google Ads ID is a warning', () => {
    expect(findEnvIssues({ ...ALL_GOOD, GOOGLE_ADS_ID: 'AW-abc' })).toEqual([
      { level: 'warn', message: 'env.malformed_ignored', variable: 'GOOGLE_ADS_ID' },
    ]);
  });

  test('a missing webhook secret is an error', () => {
    expect(findEnvIssues({ ...ALL_GOOD, REVALIDATE_SECRET: undefined })).toEqual([
      { level: 'error', message: 'env.revalidate_secret_unusable', variable: 'REVALIDATE_SECRET' },
    ]);
  });

  test('an empty webhook secret is an error', () => {
    expect(findEnvIssues({ ...ALL_GOOD, REVALIDATE_SECRET: '' })).toEqual([
      { level: 'error', message: 'env.revalidate_secret_unusable', variable: 'REVALIDATE_SECRET' },
    ]);
  });

  test('a webhook secret under 32 bytes is an error', () => {
    expect(findEnvIssues({ ...ALL_GOOD, REVALIDATE_SECRET: 'a'.repeat(31) })).toEqual([
      { level: 'error', message: 'env.revalidate_secret_unusable', variable: 'REVALIDATE_SECRET' },
    ]);
  });

  test('an empty GA4 or Google Ads ID counts as missing, as the env schema reads it', () => {
    expect(findEnvIssues({ ...ALL_GOOD, GA4_MEASUREMENT_ID: '', GOOGLE_ADS_ID: '' })).toEqual([]);
  });
});

describe('reportEnvIssues', () => {
  function bufferLogger() {
    const records: LogRecord[] = [];
    const logger = createLogger({
      minLevel: 'debug',
      sink: { write: (record) => records.push(record) },
    });
    return { logger, records };
  }

  test('logs each issue at its level, with the name of the variable', () => {
    const { logger, records } = bufferLogger();

    reportEnvIssues({ GA4_MEASUREMENT_ID: 'bad', GOOGLE_ADS_ID: 'AW-000000000' }, logger);

    expect(records.map(({ level, message, fields }) => ({ level, message, fields }))).toEqual([
      {
        level: 'warn',
        message: 'env.malformed_ignored',
        fields: { variable: 'GA4_MEASUREMENT_ID' },
      },
      {
        level: 'error',
        message: 'env.revalidate_secret_unusable',
        fields: { variable: 'REVALIDATE_SECRET' },
      },
    ]);
  });

  test('never logs the value of a variable', () => {
    const { logger, records } = bufferLogger();

    reportEnvIssues(
      { ...ALL_GOOD, REVALIDATE_SECRET: 'short-secret', GOOGLE_ADS_ID: 'AW-x' },
      logger,
    );

    expect(JSON.stringify(records)).not.toContain('short-secret');
    expect(JSON.stringify(records)).not.toContain('AW-x');
  });

  test('logs nothing when every variable is well formed', () => {
    const { logger, records } = bufferLogger();

    reportEnvIssues(ALL_GOOD, logger);

    expect(records).toEqual([]);
  });
});
