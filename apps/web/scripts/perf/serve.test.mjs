// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { GA4_MEASUREMENT_ID_PATTERN, GOOGLE_ADS_ID_PATTERN } from '../../src/config/env/env-rules';
import {
  copySharpLibraries,
  FAKE_GA4_MEASUREMENT_ID,
  FAKE_GOOGLE_ADS_ID,
  measureEnv,
  measurePorts,
} from './serve.mjs';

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

describe('copySharpLibraries', () => {
  const SHARP_LIB = join(
    '.pnpm',
    '@img+sharp-win32-x64@0.35.5',
    'node_modules',
    '@img',
    'sharp-win32-x64',
    'lib',
  );
  let root;

  /** An install with the .node of sharp and the two DLLs of libvips, and a standalone build with the .node only. */
  function layout() {
    root = mkdtempSync(join(tmpdir(), 'sharp-libs-'));
    const installed = join(root, 'install', 'node_modules');
    const standalone = join(root, 'standalone', 'node_modules');
    mkdirSync(join(installed, SHARP_LIB), { recursive: true });
    mkdirSync(join(standalone, SHARP_LIB), { recursive: true });
    for (const file of [
      'sharp-win32-x64-0.35.5.node',
      'libvips-42.dll',
      'libvips-cpp-8.18.7.dll',
    ]) {
      writeFileSync(join(installed, SHARP_LIB, file), file);
    }
    writeFileSync(join(standalone, SHARP_LIB, 'sharp-win32-x64-0.35.5.node'), 'traced');
    return { installed, standalone };
  }

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('on Windows, copies the DLLs of libvips that the file tracing of Next leaves out next to the .node of sharp', () => {
    const { installed, standalone } = layout();

    const copied = copySharpLibraries({ installed, standalone, platform: 'win32' });

    expect(copied.map((file) => file.split(/[\\/]/).pop()).sort()).toEqual([
      'libvips-42.dll',
      'libvips-cpp-8.18.7.dll',
    ]);
    expect(readFileSync(join(standalone, SHARP_LIB, 'libvips-42.dll'), 'utf8')).toBe(
      'libvips-42.dll',
    );
    expect(readFileSync(join(standalone, SHARP_LIB, 'sharp-win32-x64-0.35.5.node'), 'utf8')).toBe(
      'traced',
    );
  });

  it('copies nothing on Linux, where CI and the Docker image run the build as Next traces it', () => {
    const { installed, standalone } = layout();

    expect(copySharpLibraries({ installed, standalone, platform: 'linux' })).toEqual([]);
    expect(existsSync(join(standalone, SHARP_LIB, 'libvips-42.dll'))).toBe(false);
  });

  it('copies nothing when the standalone build has no sharp', () => {
    root = mkdtempSync(join(tmpdir(), 'sharp-libs-'));
    mkdirSync(join(root, 'standalone', 'node_modules', '.pnpm'), { recursive: true });

    expect(
      copySharpLibraries({
        installed: join(root, 'install', 'node_modules'),
        standalone: join(root, 'standalone', 'node_modules'),
        platform: 'win32',
      }),
    ).toEqual([]);
  });
});
