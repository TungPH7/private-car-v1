// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { GA4_MEASUREMENT_ID_PATTERN, GOOGLE_ADS_ID_PATTERN } from '../../src/config/env/env-rules';
import { FAKE_GA4_MEASUREMENT_ID, FAKE_GOOGLE_ADS_ID, measureEnv, measurePorts } from './serve.mjs';

describe('measurePorts', () => {
  it('moves the ports of the web and the stub api by AO_PORT_OFFSET', () => {
    expect(measurePorts({ AO_PORT_OFFSET: '100' })).toEqual({ web: 3170, api: 3171 });
  });

  it('keeps 3070 and 3071, clear of the web and the api, without AO_PORT_OFFSET, whatever the shell running the test sets', () => {
    expect(measurePorts({})).toEqual({ web: 3070, api: 3071 });
  });

  it('takes PERF_WEB_PORT and PERF_API_PORT before the offset', () => {
    expect(
      measurePorts({ AO_PORT_OFFSET: '100', PERF_WEB_PORT: '4000', PERF_API_PORT: '4001' }),
    ).toEqual({
      web: 4000,
      api: 4001,
    });
  });
});

describe('measureEnv', () => {
  it('runs the web with indexing on, the fake measurement IDs and the stub api', () => {
    const env = measureEnv({ web: 3100, api: 3101 }, { HOSTNAME: 'MY-LAPTOP' });

    expect(env).toMatchObject({
      NODE_ENV: 'production',
      HOSTNAME: '127.0.0.1',
      PORT: '3100',
      SITE_URL: 'http://127.0.0.1:3100',
      SITE_INDEXING: 'true',
      API_URL: 'http://127.0.0.1:3101',
      GA4_MEASUREMENT_ID: FAKE_GA4_MEASUREMENT_ID,
      GOOGLE_ADS_ID: FAKE_GOOGLE_ADS_ID,
    });
  });

  it('gives measurement IDs the web accepts, so it loads the Google scripts it measures', () => {
    expect(FAKE_GA4_MEASUREMENT_ID).toMatch(GA4_MEASUREMENT_ID_PATTERN);
    expect(FAKE_GOOGLE_ADS_ID).toMatch(GOOGLE_ADS_ID_PATTERN);
  });
});
